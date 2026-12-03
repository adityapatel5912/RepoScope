# RepoScope for Codegeist 2026 — Atlassian Forge Design Specification

**Date:** 2026-12-01  
**Target Hackathon:** [Codegeist 2026: Build with context. Ship with confidence.](https://codegeist2026.devpost.com/)  
**Submission Deadline:** December 22, 2026 at 8:00 PM UTC  
**Target Category & Bonus:** *Apps for Software Teams* + *Best app with Atlassian MCP* (`rovo:mcp` + open-source `SKILL.md`)  
**Budget Constraint:** **100% Free (\$0)** across all infrastructure, Atlassian accounts, and AI models.

---

## 1. Intent & Why

RepoScope (`v2.8.0`) already builds a deterministic polyglot Tree-sitter code graph powering 3-hop blast radius simulation, symbol-level contract diffs, 6-engine security + SARIF 2.1.0 scanning, git churn/bus-factor hotspots, topological onboarding, and 13 MCP tools over a single shared index.

Today, however, RepoScope has **zero Atlassian or Forge integration**—it only serves a standalone web app, local CLI, VS Code extension, and GitHub PR bot. To qualify and compete in Codegeist 2026, we will bring RepoScope’s code-graph intelligence **natively inside Jira and Atlassian Rovo** via Atlassian Forge, so engineering teams (and hackathon judges) get architecture, blast-radius, and security context directly where work is planned and triaged.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Full Codegeist 2026 Eligibility:** Ship a genuine, working Atlassian Forge app (`forge-app/manifest.yml`) updated during the Oct 27 – Dec 22, 2026 submission window, installable on any judge’s free Atlassian Cloud Developer site via a Forge sharing link.
- **Zero Cost (\$0 Stack):**
  - **Atlassian:** Free Atlassian Cloud Developer License (`go.atlassian.com/cloud-dev`), free Forge hosting/storage, and built-in Rovo LLM on the user's/judge's site.
  - **Backend Compute:** Free-tier Render web service (`render.yaml`, `plan: free`) running RepoScope's Python FastAPI engine.
  - **AI / Deterministic Engine:** Core graph, blast radius, hotspots, contract diff, and security scanners run **100% deterministically without paid LLM keys**. Optional LLM features use free-tier OpenRouter/Groq/NVIDIA models or Rovo itself.
- **Zero-Friction Judge Testing:** A judge installs the Forge app via one link, opens any Jira Project or Issue, and can either link any public GitHub repository or click **"Use Demo Repo (RepoScope)"** to see live results immediately.
- **Multi-Tenant / Multi-Project Safe:** Forge endpoints on the FastAPI backend must resolve graphs by `repo_url` (keyed by repo URL/hash) rather than mutating a single global `load_state()` repo, so concurrent judges or multiple Jira projects do not overwrite each other.

### Non-Goals
- Rewriting RepoScope’s 40+ Python Tree-sitter, taint-analysis, and NetworkX modules into Forge’s Node.js runtime.
- Requiring judges to create a Bitbucket Cloud workspace or run a local CLI/tunnel on their laptop.
- Requiring paid hosting, paid databases, or paid LLM API keys.

### Anti-Goals
- **Shallow iframe wrapper:** Simply embedding `repo-scope-nu.vercel.app` inside a Forge page without native Jira issue context, Forge Storage, Rovo actions/MCP, and Forge Remote auth (Stage 1/2 judging explicitly rejects shallow wrappers).
- **Cold-start failure:** Letting Render's free-tier 30–60s wake-up cause raw 502/timeout errors in Jira panels.
- **Blocked sharing link:** Adding a Marketplace license block or submitting the exact same app ID to Marketplace before generating the judge sharing link (Atlassian disables sharing links for licensed/Marketplace-submitted app IDs; if submitting for the Marketplace bonus, use a separate unlicensed copy for the judge install link).

---

## 3. Constraints

- **Forge Serverless Runtime:** Forge functions execute on `nodejs22` only; Python cannot run natively inside Forge FaaS. Therefore, the Python FastAPI engine connects via **Forge Remote** (`remotes` in `manifest.yml`).
- **CSP & Iframe Sandbox:** Forge Custom UI runs in a sandboxed iframe; all backend calls from Custom UI go through `@forge/bridge` (`invoke`) -> Forge resolver -> `invokeRemote('reposcope-api', ...)` so the browser never needs direct cross-origin access to Render.
- **Deliverables by Dec 22, 2026:**
  1. Working Forge app deployed to `production` with Sharing enabled (installation link).
  2. Public YouTube demo video (`< 5 minutes`) showing installation/configuration, Jira Project Page, Jira Issue Panel, and Rovo Agent / `rovo:mcp` in action.
  3. Clear Devpost description, setup instructions, category (*Apps for Software Teams*), and bonus (*Best app with Atlassian MCP*).

---

## 4. Approaches Considered

| Approach | Summary | Why Chosen / Rejected |
|---|---|---|
| **A. Jira + Rovo + Atlassian MCP via Forge Remote (Chosen)** | `jira:projectPage` (Custom UI) + `jira:issuePanel` + `rovo:mcp` + `rovo:agent` + `action`, calling FastAPI via Forge Remote on Render free tier. | **Chosen.** Works out-of-the-box on every judge's free Jira+Rovo developer site, reuses 90% of RepoScope's Python/React engine, and maps directly to *Best app with Atlassian MCP* (`rovo:mcp` + existing `SKILL.md` files). |
| **B. Bitbucket-First PR Guard** | `bitbucket:customMergeCheck` + `bitbucket:repoPullRequestCard` + Jira panel. | **Rejected as primary.** Requires judges to set up a Bitbucket Cloud workspace + repo to test, adding friction, and misses the Rovo/MCP bonus alignment. |
| **C. Teamwork Graph Connector + Confluence** | `graph:connector` syncing code owners/hotspots + `confluence:macro`. | **Rejected as primary.** High connector lifecycle boilerplate (`onConnectionChange`, object schema sync) and less immediate value for dev workflows than Jira issues + Rovo MCP. |
| **D. Pure Node.js Forge Rewrite** | Port Python engine or rely solely on `frontend/src/api/localBrowser.ts` WASM. | **Rejected.** `localBrowser.ts` lacks cross-file symbol resolution, taint analysis, CVE scanning, and contract diffs; porting 40+ Python modules in 3 weeks is unfeasible. |

---

## 5. Architecture & Component Design

### 5.1 High-Level Flow

```
Atlassian Cloud (Jira + Rovo) [Free Dev Site]
  ├── jira:projectPage (Custom UI: RepoScope Graph / MindMap / Security / Hotspots)
  ├── jira:issuePanel (Issue-aware 3-Hop Blast Radius + Hotspot Risk + Sub-task creator)
  └── rovo:mcp + rovo:agent + action (5 deterministic code-graph tools)
         │
         ▼  (@forge/bridge -> Forge Node.js Resolver -> invokeRemote)
Forge Remote (Render Free Tier: Python FastAPI `backend/`)
  ├── backend/forge_auth.py        (Verifies Forge Invocation Token / Atlassian JWKS)
  ├── backend/api/routers/forge.py (Stateless, repo_url-scoped endpoints)
  └── Existing Core Engine         (graph_builder, impact_analyzer, security_scanner, git_history, mcp_server/tools)
```

### 5.2 New `forge-app/` Workspace

Create `forge-app/` at the repository root:
1. **`forge-app/manifest.yml`:**
   - `app.runtime.name: nodejs22`
   - `app.compatibility`: `jira: { required: true }`, `confluence: { required: false }` *(note: Atlassian Forge makes Bitbucket modules mutually exclusive with Jira/Confluence in a single manifest, so Bitbucket repositories are cloned and graphed directly inside the unified Jira/Confluence/Rovo app for a single 1-click judge install link)*.
   - `app.rovo`: `tag: reposcope`, `description` (<=100 chars), `keywords` (`code-graph`, `blast-radius`, `architecture`, `security`).
   - `remotes`: `key: reposcope-api`, `baseUrl: https://<render-host>` (with `operations: [compute]`).
   - `modules`:
     - `jira:projectPage`: `key: reposcope-project-page`, `resource: reposcope-ui`, `resolver: main-resolver`.
     - `jira:issuePanel`: `key: reposcope-issue-panel`, `resource: reposcope-ui` (routed by `view.getContext()`), `resolver: main-resolver`.
     - `confluence:macro`: `key: reposcope-arch-macro`, `resource: reposcope-ui` (routed by `view.getContext()`), `resolver: main-resolver` — embeds a live RepoScope Architecture / Hotspot / Onboarding Tier card inside Confluence engineering docs.
     - `rovo:mcp`: `key: reposcope-mcp-server`, exposing 6 `action` modules.
     - `rovo:agent`: `key: reposcope-architect-agent`, using the same 6 `action` modules + system prompt instructing it to cite `file:line` and never guess architecture.
     - `action` modules (6 deterministic tools backed by `tools.py` & `security_scanner.py` via Forge Remote):
       1. `get-architecture-overview`
       2. `calculate-blast-radius`
       3. `get-ast-skeleton`
       4. `get-hotspots`
       5. `diff-interface-contracts`
       6. `scan-repo-security`
   - `permissions.scopes`: `read:jira-work`, `write:jira-work`, `read:confluence-content.summary`, `storage:app`.

2. **`forge-app/src/index.ts` (Forge Resolver & Rovo Action Handlers):**
   - Stores/reads per-Jira-project config (`{ repoUrl, defaultBranch }`) in Forge App Storage (`storage.get("project:<projectKey>")`), defaulting to a pre-configured public demo repo if unset so judges see instant value.
   - Fetches the current Jira project's Epics, Issues, Sub-tasks, and `issuelinks` via `api.asUser().requestJira(route\`/rest/api/3/search/jql\`, ...)` to build the **Jira Work Graph** and **Unified Jira ↔ Code Cross-Link Graph**.
   - Proxies UI resolver calls and Rovo action invocations to the FastAPI backend using `invokeRemote("reposcope-api", { path, method, body })`.
   - Includes `createSecuritySubtask` and `postIssueImpactComment` resolvers using `api.asUser().requestJira(...)` to turn RepoScope findings into tracked Jira sub-tasks or formatted issue comments.
   - Handles Render cold-start (`502/503/504` or timeout) by returning a structured `{ wakingUp: true }` status so the UI can show a friendly warm-up progress state and auto-retry.

3. **`forge-app/ui/` (Custom UI):**
   - **Project Page:** Reuses RepoScope’s interactive Graph / MindMap V2 / Security Suite / Hotspots / Onboarding views inside Jira via `@forge/bridge` `invoke(...)`, with a top bar supporting **GitHub or Bitbucket** repository URLs (plus a Bitbucket workspace repo browser) and **3 live graph modes**: **Code Graph (Bitbucket/GitHub)**, **Jira Work Graph (Epics, Issues & Blockers)**, and **Unified Jira ↔ Code Graph (Tickets linked to Code Hotspots)**.
   - **Issue Panel:** Focused, fast-loading panel that extracts file paths / symbol names from the Jira issue summary & description (and lets the user pick/search any file in the linked repo), displays **3-Hop Blast Radius**, **Hotspot Risk / Bus Factor**, **Impacted Tests**, **Relevant Security/Taint Findings**, **"Create Remediation Sub-task"**, and **"Post Brief to Issue"** buttons.
   - **Confluence Macro:** Renders a compact live Architecture Snapshot, Top Hotspots, or Onboarding Tiers card in Confluence pages for RFCs and team onboarding docs.

### 5.3 Backend Audit Fixes & Extensions (`backend/`)

1. **Deployment Drift & Dependencies (`backend/requirements.txt`, `render.yaml`):**
   - Update Render deployment from `1.0.0` (noted in `docs/DEPLOYMENT.md`) to `2.8.0` + Forge Remote support, and add `PyJWT[crypto]>=2.8.0`.
2. **`backend/forge_auth.py`:**
   - Validates the `Authorization: Bearer <FIT>` Forge Invocation Token sent by Forge Remote against Atlassian’s public JWKS (`https://forge.cdn.prod.atlassian-dev.net/.well-known/jwks.json`), checking `iss="forge/invocation-token"` and `aud=FORGE_APP_ID`, with a local dev bypass flag (`FORGE_DEV_BYPASS=1`) restricted to non-production environments.
3. **`backend/forge_repo_pool.py`:**
   - **Multi-Tenant Repo Isolation:** Thread-safe, `repo_url`-keyed LRU graph/clone pool (`REPO_CACHE / sha1(repo_url)[:12]`) supporting both `github.com` and `bitbucket.org` HTTPS URLs (`git clone --depth=20`), so concurrent judges and Jira projects never overwrite global `repo_tracker.load_state()`.
4. **`backend/api/routers/forge.py`:**
   - New router mounted at `/api/forge/*` in `backend/api/__init__.py` (leaving all existing `/api/*` endpoints untouched for Vercel/CLI/VS Code).
   - Endpoints:
     - `POST /api/forge/project/overview` -> architecture summary, layers, top hubs, hotspots, security summary, onboarding tiers.
     - `POST /api/forge/issue/impact` -> takes `{ repo_url, issue_summary, issue_description, target_file? }`, auto-matches mentioned files/symbols in the graph, returns 3-hop blast radius + impacted tests + security findings for those files.
     - `POST /api/forge/graph` -> returns Bitbucket/GitHub repo graph/mindmap JSON for Custom UI.
     - `POST /api/forge/jira/graph` -> combines Jira project issues (`parent`, `issuelinks`) with the pooled Bitbucket/GitHub code graph to produce the **Jira Work Graph** and **Unified Jira ↔ Code Cross-Link Graph**.
     - `POST /api/forge/security` -> runs `scan_repo_files` + `scan_taint` + `check_dependency_cves` on the pooled repo.
     - `POST /api/forge/mcp/<tool_name>` -> dispatches directly to `backend/mcp_server/tools.py` & `security_scanner.py`.

### 5.4 Open-Source `SKILL.md` Alignment (for `rovo:mcp` Bonus)
- Codegeist 2026's *Best app with Atlassian MCP* bonus explicitly notes: *"These can also be combined with open-source skill.md files which users can add to their third party agents."*
- RepoScope already has 5 validated skills in `.agents/skills/`. We will ensure their documentation/README clearly shows how to pair RepoScope's `rovo:mcp` server with those `SKILL.md` files.

---

## 6. What Is Left to the Builder

- Registering the Forge app (`forge register`) under the user's free Atlassian Developer account to obtain the `app.id` ARI in `manifest.yml`.
- Configuring `FORGE_APP_ID` on Render's free tier dashboard and verifying `/api/health` + `/api/forge/*` cold-start behavior.
- Exact UI layout polish inside the Jira Issue Panel and Project Page, plus recording the `< 5 min` YouTube demo video.
