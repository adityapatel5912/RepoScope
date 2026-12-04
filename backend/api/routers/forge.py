"""
api/routers/forge.py
Atlassian Forge Remote API router (`/api/forge/*`).

Exposes deterministic code-graph, 3-hop blast-radius, Jira↔Code cross-linking,
6-engine security + remediation patch previews, and Rovo MCP tool dispatch
behind Atlassian Forge Invocation Token (FIT) verification and the
`repo_url`-isolated LRU repository pool.
"""
from __future__ import annotations

import asyncio
import logging
from pathlib import Path
import re
from typing import Any, Literal

from fastapi import APIRouter, Body, Depends, HTTPException
from pydantic import BaseModel, Field

from arch_rules import classify
from forge_auth import ForgeContext, verify_forge_token
from forge_repo_pool import PooledRepo, forge_pool
from git_history import churn_to_api, collect_churn
from graph_analysis import entry_points, top_hubs
from graph_utils import bfs_traverse, build_adjacency
from impact_analyzer import compute_blast_radius, generate_impact_narrative
from mcp_server import tools as mcp_tools
from mindmap import build_mindmap_payload
from onboarding import build_topological_curriculum
from security_scanner import (
    _ENTROPY_VAR_PATTERN,
    _SECRET_PATTERNS,
    generate_security_patch,
    redact_secret,
    scan_repo_files,
)
import taint

log = logging.getLogger("reposcope.forge_router")

router = APIRouter(prefix="/api/forge", tags=["forge"])

_SEVERITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3}
_PATCHABLE_ENGINES = frozenset({
    "injection_sinks",
    "insecure_config",
    "auth_bypass",
    "secrets_entropy",
    "cross_file_taint",
})
_MAX_PATCH_PREVIEWS = 15


# ── Request schemas ──────────────────────────────────────────────────────────


class ProjectOverviewRequest(BaseModel):
    repo_url: str
    force_refresh: bool = False


class IssueImpactRequest(BaseModel):
    repo_url: str
    issue_summary: str = ""
    issue_description: str = ""
    target_file: str | None = None


class GraphRequest(BaseModel):
    repo_url: str
    mode: Literal["graph", "mindmap"] = "graph"
    include_symbols: bool = True
    max_nodes: int = Field(default=2000, ge=1, le=200000)


class JiraGraphRequest(BaseModel):
    repo_url: str
    project_key: str
    issues: list[dict[str, Any]] = Field(default_factory=list)


class SecurityScanRequest(BaseModel):
    repo_url: str
    include_taint: bool = True


# ── Shared internal helpers ──────────────────────────────────────────────────


async def _load_repo(repo_url: str, force_refresh: bool = False) -> PooledRepo:
    """Load or reuse a pooled repository, mapping invalid URLs to 400 and clone errors to 422."""
    try:
        return await asyncio.to_thread(
            forge_pool.get_or_load, repo_url, force_refresh=force_refresh
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def _node_file_path(node: dict[str, Any]) -> str:
    """Extract a normalized repo-relative file path from a graph node."""
    file_path = str(node.get("file") or node.get("path") or "").strip()
    if file_path:
        return file_path.replace("\\", "/")
    node_id = str(node.get("id") or "")
    if node_id.startswith("file:"):
        return node_id[len("file:") :].replace("\\", "/")
    if node.get("type") == "file":
        return str(node.get("label") or "").replace("\\", "/")
    return ""


def _degree_hubs_fallback(graph: dict, limit: int = 10) -> list[dict[str, Any]]:
    """Fallback hub ranking when scipy-backed PageRank is unavailable."""
    nodes = graph.get("nodes", []) or []
    forward, reverse = build_adjacency(graph)
    ranked: list[tuple[int, str, dict[str, Any]]] = []
    for node in nodes:
        node_id = str(node.get("id") or "")
        if not node_id:
            continue
        score = len(reverse.get(node_id, [])) * 2 + len(forward.get(node_id, []))
        ranked.append((score, node_id, node))
    ranked.sort(key=lambda item: (-item[0], item[1]))
    total_score = sum(max(1, s) for s, _, _ in ranked) or 1
    return [
        {
            "id": node_id,
            "label": node.get("label", node_id),
            "type": node.get("type", ""),
            "file": node.get("file", ""),
            "pagerank": round(max(1, score) / total_score, 6),
        }
        for score, node_id, node in ranked[:limit]
    ]


def _safe_top_hubs(graph: dict, limit: int = 10) -> list[dict[str, Any]]:
    """Return top hubs via PageRank, falling back to degree ranking if scipy is absent."""
    try:
        return top_hubs(graph, limit=limit)
    except ModuleNotFoundError:
        return _degree_hubs_fallback(graph, limit=limit)


def _safe_architecture_overview(
    graph: dict, root: str | None = None, max_depth: int = 2
) -> dict[str, Any]:
    """Call mcp_tools.architecture_overview with graceful fallback if scipy is absent."""
    try:
        return mcp_tools.architecture_overview(graph, root=root, max_depth=max_depth)
    except ModuleNotFoundError:
        nodes = graph.get("nodes", []) or []
        edges = graph.get("edges", []) or []
        if not nodes:
            return {"available": False, "reason": "the index is empty", "root": root}
        layers: dict[str, int] = {}
        for node in nodes:
            if node.get("type") == "file":
                layer = classify(str(node.get("id", "")), str(node.get("label", "")))
                layers[layer] = layers.get(layer, 0) + 1
        forward, _reverse = build_adjacency(graph)
        entries = entry_points(graph)
        reach: set[str] = set()
        for entry in entries[:50]:
            for bucket in bfs_traverse(forward, entry, max_depth=max_depth).values():
                reach.update(bucket)
        return {
            "available": True,
            "root": root,
            "summary": graph.get("summary", ""),
            "node_count": len(nodes),
            "edge_count": len(edges),
            "layers": layers,
            "top_hubs": _degree_hubs_fallback(graph, limit=10),
            "entry_points": entries[:50],
            "entry_point_count": len(entries),
            "reachable_within_depth": len(reach),
            "max_depth": max_depth,
        }


def _safe_graph_summary(graph: dict, root: str | None = None) -> dict[str, Any]:
    """Call mcp_tools.graph_summary_resource with graceful fallback if scipy is absent."""
    try:
        return mcp_tools.graph_summary_resource(graph, root=root)
    except ModuleNotFoundError:
        nodes = graph.get("nodes", []) or []
        edges = graph.get("edges", []) or []
        symbol_count = sum(1 for n in nodes if n.get("type") in ("function", "class"))
        edge_types: dict[str, int] = {}
        for edge in edges:
            edge_type = str(edge.get("type", "unknown"))
            edge_types[edge_type] = edge_types.get(edge_type, 0) + 1
        return {
            "root": root,
            "summary": graph.get("summary", ""),
            "node_count": len(nodes),
            "edge_count": len(edges),
            "file_count": sum(1 for n in nodes if n.get("type") == "file"),
            "symbol_count": symbol_count,
            "edge_types": edge_types,
            "top_hubs": _degree_hubs_fallback(graph, limit=10),
        }


def _collect_security_flags(
    local_path: str, include_taint: bool = True
) -> list[dict[str, Any]]:
    """Run RepoScope static security engines and optional taint analysis, deduped & sorted."""
    flags: list[dict[str, Any]] = list(scan_repo_files(local_path))
    if include_taint:
        try:
            flags.extend(taint.scan_repository(local_path))
        except Exception as exc:  # noqa: BLE001 - taint errors must not fail the scan
            log.warning("Taint scan skipped/failed for %s: %s", local_path, exc)

    seen: set[tuple[Any, ...]] = set()
    unique: list[dict[str, Any]] = []
    for flag in flags:
        key = (
            flag.get("type"),
            flag.get("file"),
            int(flag.get("line") or 0),
            flag.get("detail"),
        )
        if key in seen:
            continue
        seen.add(key)
        unique.append(dict(flag))

    unique.sort(
        key=lambda f: (
            _SEVERITY_ORDER.get(str(f.get("severity", "low")).lower(), 9),
            str(f.get("type", "")),
            str(f.get("file", "")),
            int(f.get("line") or 0),
        )
    )
    return unique


def _summarize_security_flags(flags: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute severity, type, and engine summary counts over security flags."""
    return {
        "total": len(flags),
        "critical": sum(1 for f in flags if f.get("severity") == "critical"),
        "high": sum(1 for f in flags if f.get("severity") == "high"),
        "medium": sum(1 for f in flags if f.get("severity") == "medium"),
        "low": sum(1 for f in flags if f.get("severity") == "low"),
        "by_type": {
            "SECRET": sum(1 for f in flags if f.get("type") == "SECRET"),
            "BREAKING": sum(1 for f in flags if f.get("type") == "BREAKING"),
            "CVE": sum(1 for f in flags if f.get("type") == "CVE"),
            "TAINT": sum(1 for f in flags if f.get("type") == "TAINT"),
            "INJECTION": sum(1 for f in flags if f.get("type") == "INJECTION"),
            "CONFIG": sum(1 for f in flags if f.get("type") == "CONFIG"),
            "AUTH_BYPASS": sum(1 for f in flags if f.get("type") == "AUTH_BYPASS"),
        },
        "by_engine": {
            "cross_file_taint": sum(
                1 for f in flags if f.get("engine") == "cross_file_taint" or f.get("type") == "TAINT"
            ),
            "secrets_entropy": sum(
                1 for f in flags if f.get("engine") == "secrets_entropy" or f.get("type") == "SECRET"
            ),
            "dependency_cve": sum(
                1 for f in flags if f.get("engine") == "dependency_cve" or f.get("type") == "CVE"
            ),
            "injection_sinks": sum(
                1 for f in flags if f.get("engine") == "injection_sinks" or f.get("type") == "INJECTION"
            ),
            "insecure_config": sum(
                1 for f in flags if f.get("engine") == "insecure_config" or f.get("type") == "CONFIG"
            ),
            "auth_bypass": sum(
                1 for f in flags if f.get("engine") == "auth_bypass" or f.get("type") == "AUTH_BYPASS"
            ),
            "breaking": sum(
                1 for f in flags if f.get("engine") == "breaking" or f.get("type") == "BREAKING"
            ),
        },
    }


_GENERIC_DIFF_ASSIGN = re.compile(
    r"""^([-]\s*[A-Za-z0-9_.-]+\s*[:=]\s*)(["']?)([^"'\r\n]+?)(\2(?:\s*(?:#.*)?)?)$"""
)


def _is_env_leak_finding(item: dict[str, Any]) -> bool:
    """Return True when a security finding comes from a committed .env file."""
    file_norm = str(item.get("file") or "").replace("\\", "/")
    base_name = file_norm.rsplit("/", 1)[-1].lower()
    is_env_file = (
        base_name == ".env"
        or (base_name.startswith(".env.") and base_name != ".env.example")
        or file_norm.lower().endswith(".env")
        or "/.env" in file_norm.lower()
    )
    return is_env_file or str(item.get("type") or "").upper() == "ENV_LEAK"


def _sanitize_diff_line(line: str, is_secret_finding: bool) -> str:
    """Redact any raw credential literals in a single unified diff line."""
    if line.startswith(("--- ", "+++ ", "@@ ")):
        return line

    sanitized = line
    for _name, pattern, _sev in _SECRET_PATTERNS:
        def _repl_secret(m: re.Match[str]) -> str:
            if m.lastindex and m.lastindex >= 2:
                val = m.group(2)
                if "<redacted>" in val:
                    return m.group(0)
                start2 = m.start(2) - m.start(0)
                end2 = m.end(2) - m.start(0)
                full = m.group(0)
                return full[:start2] + redact_secret(val) + full[end2:]
            matched = m.group(0)
            if "<redacted>" in matched:
                return matched
            return redact_secret(matched)

        sanitized = pattern.sub(_repl_secret, sanitized)

    def _repl_entropy(m: re.Match[str]) -> str:
        val = m.group(1)
        if "<redacted>" in val:
            return m.group(0)
        start1 = m.start(1) - m.start(0)
        end1 = m.end(1) - m.start(0)
        full = m.group(0)
        return full[:start1] + redact_secret(val) + full[end1:]

    sanitized = _ENTROPY_VAR_PATTERN.sub(_repl_entropy, sanitized)

    if is_secret_finding and sanitized.startswith("-") and not sanitized.startswith("---"):
        m_assign = _GENERIC_DIFF_ASSIGN.match(sanitized)
        if m_assign:
            val = m_assign.group(3).strip()
            if (
                val
                and "<redacted>" not in val
                and not val.startswith(("os.getenv", "os.environ", "${", "{{"))
            ):
                sanitized = (
                    m_assign.group(1)
                    + m_assign.group(2)
                    + redact_secret(val)
                    + m_assign.group(4)
                )

    return sanitized


def _sanitize_patch_diff(diff_text: str, is_secret_finding: bool = False) -> str:
    """Redact secrets across all lines (removed and context) of a unified diff."""
    if not diff_text:
        return diff_text
    return "\n".join(
        _sanitize_diff_line(line, is_secret_finding=is_secret_finding)
        for line in diff_text.splitlines()
    )


def _enrich_flags_with_patches(
    flags: list[dict[str, Any]], local_path: str, limit: int = _MAX_PATCH_PREVIEWS
) -> list[dict[str, Any]]:
    """Attach non-destructive unified diff previews to top patchable findings."""
    enriched: list[dict[str, Any]] = []
    previews_attached = 0
    for flag in flags:
        item = dict(flag)
        engine = str(item.get("engine") or "")
        file_rel = str(item.get("file") or "")
        is_secret_finding = (
            engine == "secrets_entropy"
            or str(item.get("type") or "").upper() == "SECRET"
        )
        can_patch = bool(item.get("patch_available")) or engine in _PATCHABLE_ENGINES
        if (
            previews_attached < limit
            and can_patch
            and file_rel
            and not _is_env_leak_finding(item)
        ):
            patch = generate_security_patch(
                file=file_rel,
                line=int(item.get("line") or 1),
                engine=engine or "injection_sinks",
                detail=str(item.get("detail") or ""),
                repo_root=local_path,
            )
            if patch.get("ok"):
                patch = dict(patch)
                patch["diff"] = _sanitize_patch_diff(
                    str(patch.get("diff") or ""),
                    is_secret_finding=is_secret_finding,
                )
                item["patch_preview"] = patch
                previews_attached += 1
        enriched.append(item)
    return enriched


# ── Pure graph matching & Jira↔Code cross-linking helpers ────────────────────


def _text_mentions_token(text: str, token: str, case_sensitive: bool = True) -> bool:
    """Check whether `token` appears in `text` with identifier/path boundaries."""
    if not token or not text:
        return False
    flags = 0 if case_sensitive else re.IGNORECASE
    pattern = rf"(?<![A-Za-z0-9_./-]){re.escape(token)}(?![A-Za-z0-9_./-])"
    return re.search(pattern, text, flags=flags) is not None


def _match_issue_nodes(
    graph: dict,
    summary: str,
    description: str,
    explicit_target: str | None,
) -> list[str]:
    """Return all matched graph node IDs for an issue in priority order."""
    nodes = graph.get("nodes", []) or []
    nodes_by_id = {str(n["id"]): n for n in nodes if n.get("id")}
    file_nodes = [n for n in nodes if n.get("type") == "file"]
    symbol_nodes = [n for n in nodes if n.get("type") in ("function", "class")]

    matched: list[str] = []
    seen: set[str] = set()

    def add_match(node_id: str | None) -> None:
        if node_id and node_id in nodes_by_id and node_id not in seen:
            seen.add(node_id)
            matched.append(node_id)

    # 1. Explicit target match (node id, exact path, basename/suffix, or symbol)
    if explicit_target and explicit_target.strip():
        target = explicit_target.strip().replace("\\", "/")
        if target in nodes_by_id:
            add_match(target)
        elif f"file:{target}" in nodes_by_id:
            add_match(f"file:{target}")
        else:
            for fn in file_nodes:
                rel = _node_file_path(fn)
                if rel == target or rel.endswith(f"/{target}") or Path(rel).name == target:
                    add_match(str(fn["id"]))
            if not matched:
                for sym in symbol_nodes:
                    if str(sym.get("label") or "") == target:
                        add_match(str(sym["id"]))

    # 2. Text matching against issue summary + description
    combined = f"{summary or ''}\n{description or ''}".strip()
    if combined:
        # Full relative paths first (longest paths first so nested paths win over shorter ones)
        sorted_files = sorted(
            file_nodes,
            key=lambda n: (-len(_node_file_path(n)), _node_file_path(n)),
        )
        for fn in sorted_files:
            rel = _node_file_path(fn)
            if rel and _text_mentions_token(combined, rel, case_sensitive=True):
                add_match(str(fn["id"]))

        # Basename matching (e.g. "auth.py" matching "backend/auth.py")
        for fn in sorted_files:
            rel = _node_file_path(fn)
            base = Path(rel).name if rel else ""
            if base and ("." in base or len(base) >= 4):
                if _text_mentions_token(combined, base, case_sensitive=True):
                    add_match(str(fn["id"]))

        # Case-insensitive fallback for file paths/basenames if none matched yet
        if not matched:
            for fn in sorted_files:
                rel = _node_file_path(fn)
                base = Path(rel).name if rel else ""
                if rel and _text_mentions_token(combined, rel, case_sensitive=False):
                    add_match(str(fn["id"]))
                elif base and ("." in base or len(base) >= 4) and _text_mentions_token(
                    combined, base, case_sensitive=False
                ):
                    add_match(str(fn["id"]))

        # Symbol label matching (functions / classes)
        for sym in symbol_nodes:
            label = str(sym.get("label") or "")
            if len(label) >= 3 and re.search(rf"\b{re.escape(label)}\b", combined):
                add_match(str(sym["id"]))

    return matched


def extract_issue_candidates(
    graph: dict,
    summary: str,
    description: str,
    explicit_target: str | None,
) -> tuple[str | None, list[str]]:
    """Match an issue to a target graph node and return top candidate file labels."""
    nodes = graph.get("nodes", []) or []
    nodes_by_id = {str(n["id"]): n for n in nodes if n.get("id")}
    matched_ids = _match_issue_nodes(graph, summary, description, explicit_target)
    primary_target = matched_ids[0] if matched_ids else None

    candidate_files: list[str] = []
    seen_files: set[str] = set()

    def add_file(path_str: str) -> None:
        norm = path_str.replace("\\", "/").strip()
        if norm and norm not in seen_files:
            seen_files.add(norm)
            candidate_files.append(norm)

    for nid in matched_ids:
        node = nodes_by_id.get(nid)
        if node:
            add_file(_node_file_path(node))

    for hub in _safe_top_hubs(graph, limit=10):
        hub_id = str(hub.get("id") or "")
        node = nodes_by_id.get(hub_id)
        if node:
            add_file(_node_file_path(node))
        elif hub.get("file"):
            add_file(str(hub["file"]))
        elif hub_id.startswith("file:"):
            add_file(hub_id[len("file:") :])

    forward, reverse = build_adjacency(graph)
    file_nodes = [n for n in nodes if n.get("type") == "file"]
    file_nodes.sort(
        key=lambda n: (
            -(len(reverse.get(n["id"], [])) * 2 + len(forward.get(n["id"], []))),
            _node_file_path(n),
        )
    )
    for fn in file_nodes:
        if len(candidate_files) >= 15:
            break
        add_file(_node_file_path(fn))

    return primary_target, candidate_files[:15]


def build_jira_code_graph(
    graph: dict,
    project_key: str,
    issues: list[dict[str, Any]],
) -> dict[str, Any]:
    """Build a unified Jira work + code dependency graph with cross-silo `touches` edges."""
    code_nodes_by_id = {
        str(n["id"]): n for n in (graph.get("nodes", []) or []) if n.get("id")
    }
    nodes_out: dict[str, dict[str, Any]] = {}
    edges_out: list[dict[str, str]] = []
    seen_edges: set[tuple[str, str, str]] = set()

    def ensure_jira_node(key: str, issue_data: dict[str, Any] | None = None) -> str:
        nid = f"jira:{key}"
        if nid not in nodes_out:
            data = issue_data or {}
            nodes_out[nid] = {
                "id": nid,
                "type": "jira_issue",
                "label": key,
                "key": key,
                "summary": str(data.get("summary") or ""),
                "status": str(data.get("status") or ""),
                "issue_type": str(data.get("issue_type") or ""),
                "project_key": project_key,
            }
        elif issue_data is not None:
            # Replace stub metadata if full issue payload arrives later in the list
            nodes_out[nid].update({
                "summary": str(issue_data.get("summary") or ""),
                "status": str(issue_data.get("status") or ""),
                "issue_type": str(issue_data.get("issue_type") or ""),
            })
        return nid

    def ensure_code_node(code_id: str) -> str | None:
        raw = code_nodes_by_id.get(code_id)
        if raw is None:
            return None
        if code_id not in nodes_out:
            raw_type = str(raw.get("type") or "file")
            norm_type = "file" if raw_type == "file" else "symbol"
            node_payload: dict[str, Any] = {
                "id": code_id,
                "type": norm_type,
                "label": str(raw.get("label") or _node_file_path(raw) or code_id),
                "file": _node_file_path(raw),
            }
            if raw_type != norm_type:
                node_payload["symbol_kind"] = raw_type
            if raw.get("line") is not None:
                node_payload["line"] = int(raw.get("line") or 0)
            if raw.get("language"):
                node_payload["language"] = raw["language"]
            nodes_out[code_id] = node_payload
        return code_id

    def add_edge(source: str, target: str, edge_type: str) -> None:
        key = (source, target, edge_type)
        if source and target and source != target and key not in seen_edges:
            seen_edges.add(key)
            edges_out.append({"source": source, "target": target, "type": edge_type})

    touched_code_ids: set[str] = set()
    issues_with_code_links: set[str] = set()

    for issue in issues:
        key = str(issue.get("key") or "").strip()
        if not key:
            continue
        issue_nid = ensure_jira_node(key, issue)

        parent_key = issue.get("parent_key")
        if isinstance(parent_key, str) and parent_key.strip():
            parent_nid = ensure_jira_node(parent_key.strip())
            add_edge(parent_nid, issue_nid, "parent_of")

        for link in issue.get("links") or []:
            if not isinstance(link, dict):
                continue
            target_key = str(link.get("target_key") or "").strip()
            if not target_key:
                continue
            raw_link_type = str(link.get("type") or "relates_to").strip().lower()
            link_type = raw_link_type.replace(" ", "_").replace("-", "_")
            if link_type in ("relates", "related_to", "relates_to"):
                link_type = "relates_to"
            elif link_type in ("block", "blocks", "is_blocked_by", "blocked_by"):
                if link_type in ("is_blocked_by", "blocked_by"):
                    target_nid = ensure_jira_node(target_key)
                    add_edge(target_nid, issue_nid, "blocks")
                    continue
                link_type = "blocks"
            target_nid = ensure_jira_node(target_key)
            add_edge(issue_nid, target_nid, link_type)

        matched_code = _match_issue_nodes(
            graph,
            str(issue.get("summary") or ""),
            str(issue.get("description") or ""),
            issue.get("target_file"),
        )
        for code_id in matched_code:
            if ensure_code_node(code_id):
                touched_code_ids.add(code_id)
                issues_with_code_links.add(issue_nid)
                add_edge(issue_nid, code_id, "touches")

    # Preserve code-to-code dependency edges among touched code nodes
    for edge in graph.get("edges", []) or []:
        src = str(edge.get("source") or "")
        dst = str(edge.get("target") or "")
        etype = str(edge.get("type") or "imports")
        if src in touched_code_ids and dst in touched_code_ids:
            add_edge(src, dst, etype)

    nodes_list = list(nodes_out.values())
    edge_counts: dict[str, int] = {}
    for edge in edges_out:
        etype = edge["type"]
        edge_counts[etype] = edge_counts.get(etype, 0) + 1

    jira_count = sum(1 for n in nodes_list if n["type"] == "jira_issue")
    code_count = sum(1 for n in nodes_list if n["type"] in ("file", "symbol"))

    return {
        "ok": True,
        "project_key": project_key,
        "nodes": nodes_list,
        "edges": edges_out,
        "summary": {
            "project_key": project_key,
            "jira_issues": jira_count,
            "code_nodes": code_count,
            "total_nodes": len(nodes_list),
            "total_edges": len(edges_out),
            "edge_counts": edge_counts,
            "linked_issues": len(issues_with_code_links),
            "unlinked_issues": max(0, jira_count - len(issues_with_code_links)),
        },
    }


# ── Route handlers ───────────────────────────────────────────────────────────


@router.post("/project/overview")
async def project_overview(
    req: ProjectOverviewRequest,
    _ctx: ForgeContext = Depends(verify_forge_token),
) -> dict[str, Any]:
    """Return architecture overview, git hotspots, security summary, and onboarding tiers."""
    pooled = await _load_repo(req.repo_url, force_refresh=req.force_refresh)

    def _compute() -> dict[str, Any]:
        arch = _safe_architecture_overview(pooled.graph, root=pooled.local_path)
        churn_report = collect_churn(pooled.local_path, 90)
        hotspots = churn_to_api(churn_report, pooled.graph)
        sec_flags = _collect_security_flags(pooled.local_path, include_taint=True)
        sec_summary = _summarize_security_flags(sec_flags)
        onboarding = build_topological_curriculum(pooled.graph)
        return {
            "ok": True,
            "repo_url": pooled.repo_url,
            "architecture": arch,
            "hotspots": hotspots,
            "security_summary": sec_summary,
            "onboarding": onboarding,
        }

    return await asyncio.to_thread(_compute)


@router.post("/issue/impact")
async def issue_impact(
    req: IssueImpactRequest,
    _ctx: ForgeContext = Depends(verify_forge_token),
) -> dict[str, Any]:
    """Match a Jira issue to code nodes and compute 3-hop blast radius + relevant security flags."""
    pooled = await _load_repo(req.repo_url)

    def _compute() -> dict[str, Any]:
        matched_target, candidate_files = extract_issue_candidates(
            pooled.graph,
            req.issue_summary,
            req.issue_description,
            req.target_file,
        )
        if matched_target is None:
            return {
                "ok": True,
                "repo_url": pooled.repo_url,
                "matched_target": None,
                "candidate_files": candidate_files,
                "blast_radius": None,
                "security_flags": [],
                "impacted_files": [],
                "narrative": None,
            }

        impact = compute_blast_radius(pooled.graph, matched_target, max_depth=3)
        impacted_files: set[str] = set()
        target_info = impact.get("target") or {}
        target_path = _node_file_path(target_info)
        if target_path:
            impacted_files.add(target_path)
        for bucket_key in ("direct_impacts", "transitive_impacts", "api_boundaries"):
            for item in impact.get(bucket_key) or []:
                fpath = _node_file_path(item)
                if fpath:
                    impacted_files.add(fpath)

        all_flags = _collect_security_flags(pooled.local_path, include_taint=True)
        relevant_flags = [
            f for f in all_flags
            if str(f.get("file") or "").replace("\\", "/") in impacted_files
        ]
        narrative = generate_impact_narrative(impact)

        return {
            "ok": True,
            "repo_url": pooled.repo_url,
            "matched_target": matched_target,
            "candidate_files": candidate_files,
            "blast_radius": impact,
            "security_flags": relevant_flags[:50],
            "impacted_files": sorted(impacted_files),
            "narrative": narrative,
        }

    return await asyncio.to_thread(_compute)


@router.post("/graph")
async def forge_graph(
    req: GraphRequest,
    _ctx: ForgeContext = Depends(verify_forge_token),
) -> dict[str, Any]:
    """Return either the full dependency graph or the hierarchical mind-map projection."""
    pooled = await _load_repo(req.repo_url)

    def _compute() -> dict[str, Any]:
        if req.mode == "mindmap":
            payload = build_mindmap_payload(
                pooled.graph,
                include_symbols=req.include_symbols,
                max_nodes=req.max_nodes,
            )
            if isinstance(payload.get("source"), dict):
                payload["source"]["root"] = pooled.local_path
            return {
                "ok": True,
                "available": True,
                "repo_url": pooled.repo_url,
                "mode": "mindmap",
                **payload,
            }

        summary = _safe_graph_summary(pooled.graph, root=pooled.local_path)
        return {
            "ok": True,
            "repo_url": pooled.repo_url,
            "mode": "graph",
            "nodes": pooled.graph.get("nodes", []) or [],
            "edges": pooled.graph.get("edges", []) or [],
            "graph_summary": summary,
        }

    return await asyncio.to_thread(_compute)


@router.post("/jira/graph")
async def forge_jira_graph(
    req: JiraGraphRequest,
    _ctx: ForgeContext = Depends(verify_forge_token),
) -> dict[str, Any]:
    """Build a unified Jira work hierarchy + code cross-link graph."""
    pooled = await _load_repo(req.repo_url)
    return await asyncio.to_thread(
        build_jira_code_graph,
        pooled.graph,
        req.project_key,
        req.issues,
    )


@router.post("/security")
async def forge_security(
    req: SecurityScanRequest,
    _ctx: ForgeContext = Depends(verify_forge_token),
) -> dict[str, Any]:
    """Run RepoScope's security engines + optional taint flow and attach patch previews."""
    pooled = await _load_repo(req.repo_url)

    def _compute() -> dict[str, Any]:
        flags = _collect_security_flags(pooled.local_path, include_taint=req.include_taint)
        summary = _summarize_security_flags(flags)
        enriched = _enrich_flags_with_patches(flags[:100], pooled.local_path)
        return {
            "ok": True,
            "repo_url": pooled.repo_url,
            "include_taint": req.include_taint,
            "total_flags": len(flags),
            "summary": summary,
            "flags": enriched,
        }

    return await asyncio.to_thread(_compute)


_ALLOWED_MCP_TOOLS = frozenset({
    "get-architecture-overview",
    "calculate-blast-radius",
    "get-ast-skeleton",
    "get-hotspots",
    "diff-interface-contracts",
    "scan-repo-security",
})


def _parse_int(value: Any, default: int, field: str = "parameter") -> int:
    """Parse an optional integer parameter, returning default on None and 400 on invalid input."""
    if value is None:
        return default
    if isinstance(value, bool):
        raise HTTPException(status_code=400, detail=f"Invalid integer for '{field}'")
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            raise HTTPException(status_code=400, detail=f"Invalid integer for '{field}'")
        try:
            return int(stripped)
        except ValueError as exc:
            raise HTTPException(
                status_code=400, detail=f"Invalid integer for '{field}'"
            ) from exc
    raise HTTPException(status_code=400, detail=f"Invalid integer for '{field}'")


@router.post("/mcp/{tool_name}")
async def forge_mcp_dispatch(
    tool_name: str,
    payload: dict[str, Any] = Body(...),
    _ctx: ForgeContext = Depends(verify_forge_token),
) -> dict[str, Any]:
    """Dispatch Rovo/MCP action requests to the 6 deterministic RepoScope tools."""
    if tool_name not in _ALLOWED_MCP_TOOLS:
        raise HTTPException(status_code=404, detail=f"Unknown MCP tool: {tool_name}")

    repo_url = payload.get("repo_url")
    if not isinstance(repo_url, str):
        raise HTTPException(status_code=400, detail="repo_url must be a non-empty string")

    max_depth = _parse_int(payload.get("max_depth"), 2, field="max_depth")
    depth = _parse_int(payload.get("depth"), 3, field="depth")
    max_symbols = _parse_int(payload.get("max_symbols"), 200, field="max_symbols")
    limit = _parse_int(payload.get("limit"), 10, field="limit")

    pooled = await _load_repo(repo_url, force_refresh=bool(payload.get("force_refresh", False)))

    def _dispatch() -> dict[str, Any]:
        if tool_name == "get-architecture-overview":
            return _safe_architecture_overview(
                pooled.graph, root=pooled.local_path, max_depth=max_depth
            )

        if tool_name == "calculate-blast-radius":
            target_file = str(payload.get("target_file") or "").strip()
            if not target_file:
                return {"available": False, "reason": "target_file is required"}
            target_symbol = payload.get("target_symbol")
            return mcp_tools.blast_radius(
                pooled.graph,
                target_file=target_file,
                target_symbol=target_symbol,
                depth=depth,
            )

        if tool_name == "get-ast-skeleton":
            file_path = str(
                payload.get("file_path") or payload.get("target_file") or ""
            ).strip()
            if not file_path:
                return {"available": False, "reason": "file_path is required"}
            return mcp_tools.ast_skeleton(
                pooled.graph,
                root=pooled.local_path,
                file_path=file_path,
                max_symbols=max_symbols,
            )

        if tool_name == "get-hotspots":
            return mcp_tools.hotspots(
                pooled.graph, root=pooled.local_path, limit=limit
            )

        if tool_name == "diff-interface-contracts":
            file_path = str(
                payload.get("file_path") or payload.get("target_file") or ""
            ).strip()
            return mcp_tools.diff_interface_contracts(
                pooled.graph,
                file_path=file_path,
                patch=payload.get("patch"),
                old_source=payload.get("old_source"),
                new_source=payload.get("new_source"),
                include_consumers=bool(payload.get("include_consumers", True)),
            )

        # scan-repo-security
        include_taint = bool(payload.get("include_taint", True))
        flags = _collect_security_flags(pooled.local_path, include_taint=include_taint)
        summary = _summarize_security_flags(flags)
        enriched = _enrich_flags_with_patches(flags[:100], pooled.local_path)
        return {
            "available": True,
            "repo_url": pooled.repo_url,
            "total_flags": len(flags),
            "summary": summary,
            "flags": enriched,
        }

    return await asyncio.to_thread(_dispatch)
