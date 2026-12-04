# Codegeist 2026 Demo Video Shot List (< 5 Minutes)

**Target Runtime:** 3:45 – 4:30 (strictly under the 5:00 Codegeist limit)  
**Audio/Clips Note:** Record clean 1080p/1440p screen clips for each shot below; we will edit, speed-ramp loading waits, add callouts/transitions, and assemble the final launch video once clips are ready.

---

## Shot 1 — Hook & The Problem (0:00 – 0:30)
- **Visual:** Open a real Jira Issue (`PROJ-42`) before installing or looking at RepoScope, then briefly flash a giant repo file tree.
- **Voiceover / Point:** *"Tickets say 'update auth verification'—but Jira doesn't know which callers break across 3 hops, which tests cover it, or whether the file has a bus factor of 1."*

## Shot 2 — One-Click Setup & Architecture Control Plane (`jira:projectPage`, 0:30 – 1:30)
- **Visual:** Click **RepoScope** in the Jira Project sidebar.
  1. Click **Use Demo Repo (RepoScope)** (or paste a **Bitbucket** repo URL like `https://bitbucket.org/atlassian/atlassian-connect-express` or your own Bitbucket/GitHub repo) -> **Save**.
  2. Show the **3 Live Graph Modes** in `GraphCanvas`:
     - **Code Graph (Bitbucket / GitHub)** — zoom/pan, click a central hub node to inspect callers/imports.
     - **Jira Work Graph** — Epics, Stories, Sub-tasks, and `blocks` chains fetched live via `/rest/api/3/search/jql`.
     - **Unified Jira ↔ Code Graph** — highlight `touches` edges linking blocked Jira tickets directly to high-churn code hotspots!

## Shot 3 — Jira Issue Blast Radius & 1-Click Actions (`jira:issuePanel`, 1:30 – 2:30)
- **Visual:** Open Jira Issue `PROJ-42` (whose summary/description mentions a real module like `impact_analyzer.py` or `forge_auth.py`) and expand **RepoScope Blast Radius**.
  1. Show the auto-matched target, **3-Hop Blast Radius** (Hop 1 Direct → Hop 2 Transitive → Hop 3 API Boundaries), **Impacted Tests**, and **Relevant Security Findings**.
  2. Click **Post Impact Brief Comment** -> refresh/scroll comments to show the formatted Jira ADF brief posted on the ticket.
  3. Click **Create Security Sub-task** -> show the newly created Jira Sub-task with redacted details linked under the parent ticket.

## Shot 4 — Security Suite, Hotspots & Topological Onboarding (2:30 – 3:15)
- **Visual:** Back in the Jira Project Page:
  1. Open **Hotspots & Bus Factor** tab -> point out `PageRank × Churn / BusFactor` risk warning.
  2. Open **Security & Taint** tab -> expand a finding to show the CWE badge + **secret-redacted unified diff remediation preview**.
  3. Open **Onboarding Path** tab -> show Kahn topological tiers (`Foundations -> Core Logic -> Application Boundary`).

## Shot 5 — Rovo Architect Agent, `rovo:mcp` & Open-Source `SKILL.md` (3:15 – 4:00)
- **Visual:** Open **Rovo Chat** in Jira/Confluence and ask **RepoScope Architect**:
  - Prompt: *"What is the 3-hop blast radius and security risk if we modify `backend/api/routers/forge.py`?"*
  - Show Rovo invoking the deterministic `rovo:mcp` actions (`calculate-blast-radius`, `scan-repo-security`) and answering with exact `file:line` citations.
  - Briefly flash `.agents/skills/` (`blast-radius-guard/SKILL.md`, `zero-grep-architect/SKILL.md`) showing third-party agent compatibility.

## Shot 6 — Confluence Architecture Snapshot Macro & Close (4:00 – 4:30)
- **Visual:** Open a Confluence RFC/onboarding page -> type `/RepoScope Architecture Snapshot` -> show the live architecture, hotspots, and onboarding tiers card embedded in Confluence.
- **Close:** End card showing **Install Link**, **100% Free Stack**, and *"RepoScope: Build with context. Ship with confidence."*
