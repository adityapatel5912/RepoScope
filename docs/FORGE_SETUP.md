# RepoScope for Atlassian Forge (Codegeist 2026 Guide)

RepoScope brings deterministic polyglot **Tree-sitter code graphs**, **3-hop blast radius simulation**, **Jira Work ↔ Code cross-link graphs**, **6-engine security + taint auditing**, and **Rovo Agent / Atlassian MCP (`rovo:mcp`) tools** natively into Jira and Confluence on a **100% free (`\$0`) stack**.

> **Codegeist 2026 Presentation:** [`RepoScope_Codegeist_2026_Deck.pdf`](../RepoScope_Codegeist_2026_Deck.pdf) ([editable PPTX](../RepoScope_Codegeist_2026_Deck.pptx))

![RepoScope for Atlassian — Graph-Grounded Forge Architecture](../forge-architecture.png)

![RepoScope Jira-to-Code 3-Hop Blast Radius & 99.8% Context Savings](../jira-blast-radius-hero.png)

---

## Architecture & $0 Deployment Topology

```
Atlassian Cloud (Test Site: https://reposcope-dev.atlassian.net · App ID: ari:cloud:ecosystem::app/1eec6763-2050-41c5-bdb8-ed782811deb8)
  ├── jira:projectPage (reposcope-project-page)  ── Code Graph (Bitbucket/GitHub) · Jira Work Graph · Unified Jira ↔ Code Graph
  ├── jira:issuePanel  (reposcope-issue-panel)   ── 3-Hop Blast Radius · Impacted Tests · Sub-task & Brief Actions
  ├── macro            (reposcope-arch-macro)    ── Live Architecture Snapshot, Hotspots & Onboarding Tiers
  └── rovo:mcp (reposcope-mcp-server) + rovo:agent (reposcope-architect-agent)
         │                                       ── 6 action tools + open-source .agents/skills/*/SKILL.md
         ▼  (@forge/bridge -> Forge nodejs22.x resolver -> invokeRemote)
Forge Remote & FastAPI Backend (Render Free: https://reposope.onrender.com)
  ├── backend/forge_auth.py         ── Verifies RS256 Forge Invocation Token (FIT) via JWKS
  ├── backend/forge_repo_pool.py    ── Thread-safe, repo_url-isolated LRU pool (GitHub & Bitbucket HTTPS)
  └── backend/api/routers/forge.py  ── /api/forge/* endpoints over RepoScope's shared graph engine
         ▲
         ├── Vercel Project #1 (repo-scope): frontend/ -> https://repo-scope-nu.vercel.app (proxies /api/* to Render)
         ├── Vercel Project #2 (reposcope-forge): forge-app/ui/ standalone preview (forge-app/ui/vercel.json)
         └── Keep-Alive Cron (.github/workflows/keepalive.yml): pings /api/health every 10 minutes 24/7
```

### 3-Part Free ($0) Deployment Topology

1. **Main Web App (Vercel Project #1 — `repo-scope`):** [`frontend/`](../frontend/vercel.json) deployed at `https://repo-scope-nu.vercel.app`, proxying `/api/*` to Render.
2. **Forge Custom UI & Standalone Preview (Atlassian Forge Cloud + Vercel Project #2 — `reposcope-forge`):** `forge-app/ui/` hosted natively inside Atlassian Forge for Jira/Confluence/Rovo (`forge deploy`), plus a standalone Vercel preview at [reposcope-forge.vercel.app](https://reposcope-forge.vercel.app) ([`forge-app/ui/vercel.json`](../forge-app/ui/vercel.json)).
3. **FastAPI + Forge Remote Backend (Render Free — `https://reposope.onrender.com`):** Single Python backend ([`render.yaml`](../render.yaml)) serving `/api/*` and `/api/forge/*` with RS256 Forge Invocation Token (JWKS) verification, kept warm 24/7 by [`.github/workflows/keepalive.yml`](../.github/workflows/keepalive.yml) pinging `/api/health` every 10 minutes.

---

## Step 1: Deploy RepoScope Backend (Render Free Tier)

1. Push/connect the repository in Render using [`render.yaml`](../render.yaml) (`plan: free`, service `reposcope-api`, live at `https://reposope.onrender.com`).
2. Verify dependencies in [`backend/requirements.txt`](../backend/requirements.txt) include `PyJWT[crypto]>=2.8.0`.
3. Verify the deployment is live and healthy:
   ```bash
   curl -i https://reposope.onrender.com/api/health
   ```
   Expected JSON contains `"status": "healthy"` and `"version": "2.8.0"`.
4. Ensure `FORGE_APP_ID=ari:cloud:ecosystem::app/1eec6763-2050-41c5-bdb8-ed782811deb8` and `ENVIRONMENT=production` are set in Render's Environment tab (with `FORGE_DEV_BYPASS=0` — never set `FORGE_DEV_BYPASS=1` in production).
5. **24/7 Keep-Alive Cronjob:** Render Free spins down after 15 minutes of inactivity. Our repo-owned GitHub Actions workflow [`.github/workflows/keepalive.yml`](../.github/workflows/keepalive.yml) pings `https://reposope.onrender.com/api/health` every 10 minutes (`*/10 * * * *`) to keep the backend warm 24/7.

---

## Step 2: Register, Build & Deploy the Forge App (`$0`)

1. Sign up for a free **Atlassian Cloud Developer License** at `https://go.atlassian.com/cloud-dev` (target test site: `https://reposcope-dev.atlassian.net`).
2. Authenticate the Forge CLI — either interactively (`forge login`) or non-interactively for CI/headless shells using your Atlassian API token:
   ```bash
   # Interactive
   forge login

   # Non-interactive (CI / headless)
   export FORGE_EMAIL="<your-atlassian-email>"
   export FORGE_API_TOKEN="<your-atlassian-api-token>"
   ```
3. Build the Custom UI bundle and install Forge dependencies:
   ```bash
   cd forge-app/ui
   npm install
   npm run build
   cd ..
   npm install
   ```
   *(If registering a fresh app instead of deploying the existing RepoScope app, run `forge register`.)*
4. Confirm [`forge-app/manifest.yml`](../forge-app/manifest.yml):
   - `app.id` is `ari:cloud:ecosystem::app/1eec6763-2050-41c5-bdb8-ed782811deb8` (or your registered ARI from `forge register`).
   - `remotes[0].baseUrl` points to `https://reposope.onrender.com`.
   - `FORGE_APP_ID` on Render matches `app.id`.
5. Deploy to production and install onto your Atlassian Cloud Developer site (`https://reposcope-dev.atlassian.net`):
   ```bash
   forge deploy -e production
   forge install --site reposcope-dev.atlassian.net --product jira --environment production
   forge install --site reposcope-dev.atlassian.net --product confluence --environment production
   ```

### Optional: Vercel Deployments (`repo-scope` & `reposcope-forge`)

- **Vercel Project #1 (`repo-scope`):** Deploy [`frontend/`](../frontend/vercel.json) to Vercel (`https://repo-scope-nu.vercel.app`) for the full RepoScope web app; `/api/:path*` rewrites directly to `https://reposope.onrender.com/api/:path*`.
- **Vercel Project #2 (`reposcope-forge`):** Deploy [`forge-app/ui/`](../forge-app/ui/vercel.json) to Vercel for a standalone Custom UI preview outside the Jira/Confluence iframe.

---

## Step 3: Generate the Judge Installation Link (Devpost Requirement)

> **Important:** Apps submitted for Atlassian Marketplace listing or carrying a Marketplace license cannot generate a direct installation sharing link. Keep your Devpost-shared app ID **unlicensed / unsubmitted to Marketplace** (if also submitting to Marketplace, clone to a separate app ID for the Marketplace listing).

1. Open [Atlassian Developer Console](https://developer.atlassian.com/console/myapps/) and select your RepoScope app.
2. Go to **Distribution** -> **Edit** under Distribution controls.
3. Choose **Sharing** (outside organization) so hackathon judges can install it on their own test sites.
4. Select **Jira** and **Confluence**, save changes, and copy the **Installation Link** for your Devpost submission form.

---

## Step 4: Judge Testing Walkthrough (Zero Setup Friction)

1. Install the app via the sharing link onto any Jira + Confluence Cloud site.
2. Open any Jira Project -> select **RepoScope** in the left sidebar (`jira:projectPage`):
   - Click **Use Demo Repo (RepoScope)** for instant graphs, or paste any public **GitHub** (`https://github.com/owner/repo`) or **Bitbucket** (`https://bitbucket.org/workspace/repo`) URL and click **Save**.
   - Switch between **Code Graph (Bitbucket/GitHub)**, **Jira Work Graph**, and **Unified Jira ↔ Code Graph** to see how Jira Epics, Issues, and Blockers map onto code files and hotspots.
   - Explore **Hotspots & Bus Factor**, **Security & Taint** (with redacted unified-diff patches), and **Onboarding Path**.
   - *(Note: On Render's free tier, the first request after 15 minutes of inactivity automatically shows a warm-up banner and retries every 5s until the backend wakes up.)*
3. Open any Jira Issue mentioning a file/symbol (e.g., `auth.py` or `impact_analyzer.py`) -> expand **RepoScope Blast Radius** (`jira:issuePanel`):
   - Inspect **3-Hop Blast Radius**, **Impacted Tests**, and **Security Findings**.
   - Click **Create Security Sub-task** or **Post Impact Brief Comment** to write context directly back to Jira.
4. Open **Rovo Chat** or connect an external MCP client to `reposcope-mcp-server` (`rovo:mcp`):
   - Exposed tools: `get-architecture-overview`, `calculate-blast-radius`, `get-ast-skeleton`, `get-hotspots`, `diff-interface-contracts`, `scan-repo-security`.
   - Pair with RepoScope's 5 open-source agent skills in [`.agents/skills/`](../.agents/skills):
     - `blast-radius-guard/SKILL.md`
     - `zero-grep-architect/SKILL.md`
     - `pr-contract-shield/SKILL.md`
     - `onboarding-navigator/SKILL.md`
     - `dead-code-surgeon/SKILL.md`
5. In **Confluence**, type `/RepoScope Architecture Snapshot` on any page to embed the live `macro` (`reposcope-arch-macro`).

---

## Local Testing & Verification (Zero Deployment)

Run the Forge Custom UI locally against your live local FastAPI backend (the Vite dev server on `:5175` proxies `/api/forge/*` to `http://127.0.0.1:8000` when opened outside a Forge iframe):

```powershell
# Terminal 1: FastAPI backend with Forge dev auth bypass
$env:FORGE_DEV_BYPASS = "1"
$env:ENVIRONMENT = "development"
cd backend
C:\Python314\python.exe -m uvicorn main:app --reload --port 8000

# Terminal 2: Forge Custom UI dev server
cd forge-app\ui
npm run dev
```

Preview each surface directly in your browser:
- **Jira Project Page:** `http://localhost:5175/?surface=project`
- **Jira Issue Panel:** `http://localhost:5175/?surface=issue`
- **Confluence Macro:** `http://localhost:5175/?surface=macro`

```bash
# Full backend pytest suite (Python 3.14 with Tree-sitter + SciPy)
C:\Python314\python.exe -m pytest backend/tests/ -v

# Forge resolvers, manifest helpers & UI tests
cd forge-app
npm run build && npm run typecheck && npm test

# Custom UI bundle
cd ui && npm run build
```

For your demo video recording script and scene breakdown, see [`docs/CODEGEIST_DEMO_SHOTLIST.md`](CODEGEIST_DEMO_SHOTLIST.md).
