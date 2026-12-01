"""
agent_dispatcher.py
Deterministic agentic tool dispatcher for RepoScope's AI Assistant.

Executes RepoScope's deterministic analysis engines (PR Bot, 6-engine Security
Audit, 3-hop Blast Radius Simulator, Graph Insights, Hotspots/Time Machine/
Incidents, Topological Student Curriculum, Guided Tours, and Reverse-Prompt
metrics) directly from natural-language chat queries so both backend SSE chat
and Firebase Hybrid AI reason over live tool output.
"""

from __future__ import annotations

import asyncio
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from chat_actions import detect_chat_actions

log = logging.getLogger("reposcope.agent_dispatcher")


def _find_mentioned_node(message: str, graph: dict) -> dict | None:
    """Best-effort lookup of a file or symbol referenced in a chat query."""
    msg_lower = message.lower()
    nodes = graph.get("nodes") or []
    # Prefer exact file path or longest label match so `backend/main.py` beats `main.py`
    matches: list[tuple[int, dict]] = []
    for n in nodes:
        lbl = str(n.get("label") or "")
        fpath = str(n.get("file") or "")
        for cand in (lbl, fpath):
            if cand and len(cand) >= 3 and cand.lower() in msg_lower:
                matches.append((len(cand), n))
                break
    if not matches:
        return None
    matches.sort(key=lambda item: (-item[0], 0 if item[1].get("type") == "file" else 1))
    return matches[0][1]


def _local_changed_files(repo_root: str | None) -> list[dict]:
    """Collect recently changed files from local git status/HEAD~1 as PR Bot fallback."""
    if not repo_root:
        return []
    from git_history import _run_git

    root = Path(repo_root)
    if not root.is_dir():
        return []
    out = _run_git(root, ["diff", "--name-only", "HEAD~1..HEAD"], timeout=5)
    if not out:
        out = _run_git(root, ["status", "--porcelain"], timeout=5)
        if not out:
            return []
        files = [line[3:].strip() for line in out.splitlines() if len(line) > 3]
    else:
        files = [line.strip() for line in out.splitlines() if line.strip()]
    return [{"filename": f, "status": "modified"} for f in files[:25]]


async def dispatch_agent_tools(
    message: str,
    graph: dict,
    repo_root: str | None,
    mode: str = "understanding",
    repo: str | None = None,
    session_id: str | None = None,
) -> Dict[str, Any]:
    """Run matching RepoScope tools for a chat query and return structured context + actions."""
    actions = detect_chat_actions(message, graph=graph, current_mode=mode)
    if not message or not isinstance(message, str):
        return {"executed_tools": [], "tool_context": "", "actions": actions}

    msg = message.lower().strip()
    executed_tools: list[dict[str, str]] = []
    context_blocks: list[str] = []
    nodes = graph.get("nodes") or []

    # 1. PR Bot / PR Impact (direct execution!)
    pr_match = re.search(r"\bpr\s*#?(\d+)\b|\bpull\s*request\s*#?(\d+)\b", msg)
    wants_pr = bool(pr_match) or any(
        k in msg
        for k in ("pr bot", "pr impact", "pull request", "review pr", "contract diff", "breaking contract", "merge gate")
    )
    if wants_pr and nodes:
        pr_num = int(pr_match.group(1) or pr_match.group(2)) if pr_match else None
        pr_ran = False
        if pr_num and repo and "/" in repo:
            try:
                from byok_manager import get_user_token
                from pr_impact import build_pr_impact
                from repo_loader import fetch_pr
                from runtime_config import next_guarded_github_token

                owner, repo_name = repo.split("/", 1)
                user_pat = get_user_token(session_id) if session_id else None
                token = next_guarded_github_token(user_pat)
                meta, files = await fetch_pr(owner, repo_name, pr_num, token)
                pr_report = await asyncio.to_thread(build_pr_impact, graph, meta, files, None, repo_root)
                summary = f"PR #{pr_num}: {pr_report.get('risk_level', '').upper()} ({pr_report.get('risk_score', 0)}/10), {pr_report.get('files_analyzed', 0)} files"
                executed_tools.append({"tool": "pr_bot", "label": "PR Bot", "summary": summary})
                context_blocks.append(f"[TOOL: PR Bot (#{pr_num})]\n{pr_report.get('comment', '')[:2800]}")
                pr_ran = True
            except Exception as exc:
                log.debug("PR Bot GitHub fetch fallback to local PR chat: %s", exc)

        if not pr_ran:
            try:
                from pr_chat import ChatRequest, answer as pr_answer

                mentioned = _find_mentioned_node(message, graph)
                changed = (
                    [{"filename": mentioned.get("file") or mentioned.get("label"), "status": "modified"}]
                    if mentioned
                    else await asyncio.to_thread(_local_changed_files, repo_root)
                )
                if not changed and repo:
                    changed = [{"filename": repo, "status": "modified"}]
                pr_res = await asyncio.to_thread(
                    pr_answer,
                    ChatRequest(comment=message, changed_files=changed, graph=graph),
                )
                reply = str(pr_res.get("answer") or pr_res.get("reply") or "").strip()
                try:
                    from pr_impact import build_pr_impact

                    local_pr = await asyncio.to_thread(
                        build_pr_impact,
                        graph,
                        {"title": "Workspace PR Review", "number": 0},
                        changed,
                        None,
                        repo_root,
                    )
                    pr_comment = str(local_pr.get("comment") or "").strip()
                    risk_lbl = str(local_pr.get("risk_level") or "low").upper()
                    risk_sc = local_pr.get("risk_score", 0)
                    executed_tools.append({
                        "tool": "pr_bot",
                        "label": "PR Bot",
                        "summary": f"{risk_lbl} ({risk_sc}/10) · {len(changed)} file(s)",
                    })
                    combined = "\n\n".join(p for p in (reply, pr_comment) if p)
                    context_blocks.append(f"[TOOL: PR Bot]\n{combined[:2600]}")
                except Exception:
                    if reply:
                        executed_tools.append({
                            "tool": "pr_bot",
                            "label": "PR Bot",
                            "summary": f"Analyzed {len(changed)} changed file(s)",
                        })
                        context_blocks.append(f"[TOOL: PR Bot]\n{reply[:2400]}")
            except Exception as exc:
                log.warning("PR Bot tool execution failed: %s", exc)

    # 2. 6-Engine Security Audit
    if any(k in msg for k in ("security", "vulnerability", "cve", "taint", "injection", "secret", "audit", "cwe", "sarif")) and repo_root:
        try:
            from security_scanner import scan_repo_files

            flags = await asyncio.to_thread(scan_repo_files, repo_root)
            by_sev = {"critical": 0, "high": 0, "medium": 0, "low": 0}
            for f in flags:
                sev = str(f.get("severity", "low")).lower()
                by_sev[sev] = by_sev.get(sev, 0) + 1
            top_lines = [
                f"- [{f.get('severity', 'low').upper()}] {f.get('type')}: {f.get('file')}:{f.get('line', 1)} — {f.get('detail', '')}"
                for f in flags[:8]
            ]
            summary = f"{len(flags)} findings (C:{by_sev['critical']} H:{by_sev['high']} M:{by_sev['medium']})"
            executed_tools.append({"tool": "security_scan", "label": "Security Suite", "summary": summary})
            context_blocks.append(
                f"[TOOL: 6-Engine Security Scan]\nSummary: {summary}\n"
                + ("\n".join(top_lines) if top_lines else "No findings detected.")
            )
        except Exception as exc:
            log.warning("Security tool execution failed: %s", exc)

    # 3. 3-Hop Blast Radius Impact Simulator
    if any(k in msg for k in ("what breaks", "blast radius", "simulate", "impact of", "if i change", "who calls", "dependents")) and nodes:
        try:
            from impact_analyzer import compute_blast_radius

            target = _find_mentioned_node(message, graph)
            if not target:
                file_nodes = [n for n in nodes if n.get("type") == "file"]
                target = file_nodes[0] if file_nodes else None
            if target:
                impact = await asyncio.to_thread(compute_blast_radius, graph, target["id"], 3)
                direct = [d.get("label") for d in (impact.get("direct_impacts") or [])[:6]]
                trans = [t.get("label") for t in (impact.get("transitive_impacts") or [])[:6]]
                summary = f"{target.get('label')}: {impact.get('risk_level', '').upper()} ({impact.get('risk_score', 0)}/10), {impact.get('total_impacted', 0)} impacted"
                executed_tools.append({"tool": "impact_analyzer", "label": "Impact Simulator", "summary": summary})
                context_blocks.append(
                    f"[TOOL: 3-Hop Blast Radius for {target.get('label')}]\n"
                    f"Risk: {impact.get('risk_level')} ({impact.get('risk_score')}/10) · Total impacted: {impact.get('total_impacted', 0)}\n"
                    f"Hop 1 Direct: {', '.join(direct) or 'none'}\n"
                    f"Hop 2+ Transitive: {', '.join(trans) or 'none'}\n"
                    f"Suggested tests: {', '.join((impact.get('suggested_tests') or [])[:4]) or 'none'}"
                )
        except Exception as exc:
            log.warning("Impact tool execution failed: %s", exc)

    # 4. Graph Insights (cycles, hubs, unreachable)
    if any(k in msg for k in ("cycle", "circular", "unreachable", "dead code", "hub", "pagerank", "insight", "central")) and nodes:
        try:
            from graph_analysis import cycle_details, top_hubs, unreachable_nodes

            cycles = await asyncio.to_thread(cycle_details, graph)
            hubs = await asyncio.to_thread(top_hubs, graph, 6)
            unreach = await asyncio.to_thread(unreachable_nodes, graph)
            hub_txt = ", ".join(f"{h.get('label')} (in:{h.get('in_degree', 0)})" for h in hubs[:5])
            cyc_txt = "; ".join(" <-> ".join(c.get("members", [])[:3]) for c in cycles[:3])
            summary = f"{len(cycles)} cycles, {len(hubs)} hubs, {len(unreach)} unreachable"
            executed_tools.append({"tool": "graph_insights", "label": "Graph Insights", "summary": summary})
            context_blocks.append(
                f"[TOOL: Graph Insights]\n"
                f"Cycles ({len(cycles)}): {cyc_txt or 'none'}\n"
                f"Top Central Hubs: {hub_txt or 'none'}\n"
                f"Static Unreachable Symbols Estimate: {len(unreach)}"
            )
        except Exception as exc:
            log.warning("Graph insights tool execution failed: %s", exc)

    # 5. Hotspots, Time Machine & Incidents
    if any(k in msg for k in ("hotspot", "churn", "bus factor", "time machine", "who changed", "frequent", "incident", "drift")) and repo_root:
        try:
            from git_history import compare_refs, compute_hotspots
            from repo_tracker import get_incidents

            if any(k in msg for k in ("time machine", "compare", "drift")):
                diff = await asyncio.to_thread(compare_refs, repo_root, "HEAD~5", "HEAD")
                summary = diff.get("summary", "HEAD~5..HEAD compared")
                executed_tools.append({"tool": "time_machine", "label": "Time Machine", "summary": str(summary)[:80]})
                context_blocks.append(
                    f"[TOOL: Git Time Machine (HEAD~5..HEAD)]\n"
                    f"Summary: {summary}\n"
                    f"Modified: {', '.join((diff.get('modified_files') or [])[:8])}\n"
                    f"Drift: {'; '.join((diff.get('architectural_drift') or [])[:4]) or 'none'}"
                )
            elif "incident" in msg:
                incs = await asyncio.to_thread(get_incidents, 10)
                executed_tools.append({"tool": "incidents", "label": "Incident Feed", "summary": f"{len(incs)} recorded event(s)"})
                lines = [f"- [{i.get('severity', 'low')}] {i.get('category')}: {i.get('triage')}" for i in incs[:5]]
                context_blocks.append("[TOOL: Incident Timeline]\n" + ("\n".join(lines) if lines else "No recent incidents."))
            else:
                hs = await asyncio.to_thread(compute_hotspots, repo_root, 15)
                top_files = [
                    f"- {f['path']} (score {f['hotspot_score']}, commits {f['commits']}, owner {f['primary_author']})"
                    for f in (hs.get("files") or [])[:6]
                ]
                qsum = hs.get("quadrant_summary") or {}
                summary = f"Critical:{qsum.get('critical', 0)} Debt:{qsum.get('debt', 0)} Active:{qsum.get('active', 0)}"
                executed_tools.append({"tool": "hotspots", "label": "Hotspots & Churn", "summary": summary})
                context_blocks.append(
                    f"[TOOL: Hotspots & Bus Factor]\nQuadrants: {qsum}\n"
                    + ("\n".join(top_files) if top_files else "No git churn available.")
                )
        except Exception as exc:
            log.warning("Metrics tool execution failed: %s", exc)

    # 6. Topological Student Curriculum
    if any(k in msg for k in ("onboard", "curriculum", "learning path", "student mode", "tier 1", "where to start")) and nodes:
        try:
            from onboarding import build_topological_curriculum

            curr = await asyncio.to_thread(build_topological_curriculum, graph)
            tier_lines = [
                f"Tier {t['tier']} ({t['name']}): {', '.join(f['path'] for f in (t.get('files') or [])[:3])}"
                for t in (curr.get("tiers") or [])
            ]
            summary = f"{curr.get('total_tiers', 4)} tiers, {curr.get('scc_count', 0)} SCCs"
            executed_tools.append({"tool": "onboarding", "label": "Student Curriculum", "summary": summary})
            context_blocks.append("[TOOL: Topological Student Curriculum]\n" + "\n".join(tier_lines))
        except Exception as exc:
            log.warning("Onboarding tool execution failed: %s", exc)

    # 7. Guided Tour
    if any(k in msg for k in ("tour", "walk through", "guide me through", "request lifecycle")) and nodes:
        try:
            from tour_generator import build_tour

            track = "request_lifecycle"
            if "data" in msg or "store" in msg:
                track = "data_flow"
            elif "impact" in msg or "hub" in msg:
                track = "change_impact"
            elif "onboard" in msg:
                track = "onboarding"
            tour = await asyncio.to_thread(build_tour, graph, message, 6, None, track, None)
            stops = [f"{s['step']}. {s['file']}:{s.get('line', 1)} — {s.get('explanation', '')}" for s in (tour.get("steps") or [])[:5]]
            executed_tools.append({"tool": "tour", "label": "Code Tour", "summary": f"{tour.get('total_steps', 0)} stops ({track})"})
            context_blocks.append(f"[TOOL: Guided Tour ({track})]\n" + "\n".join(stops))
        except Exception as exc:
            log.warning("Tour tool execution failed: %s", exc)

    tool_context = "\n\n".join(context_blocks)
    return {
        "executed_tools": executed_tools,
        "tool_context": tool_context,
        "actions": actions,
    }
