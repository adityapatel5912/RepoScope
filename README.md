<div align="center">
  <img src="RepoScope%20Logo.png" alt="RepoScope Logo" width="112" />
  <h1>RepoScope</h1>
  <p><strong>The Code Graph Engine for Humans and Agents, Over One Shared Index.</strong></p>
</div>

[![Release: 2.8.0](https://img.shields.io/badge/Release-2.8.0-blue.svg)](pyproject.toml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue)](LICENSE)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB)
![React](https://img.shields.io/badge/React-18-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688)
![MCP](https://img.shields.io/badge/MCP-stdio%20%2B%20Streamable%20HTTP-6E56CF)

![RepoScope — Hybrid AI Architecture Banner](RepoScope%20Banner.png)

## Codegeist 2026 — RepoScope for Atlassian (Jira, Confluence & Rovo)

> **Codegeist 2026 Deck:** [`RepoScope_Codegeist_2026_Deck.pdf`](RepoScope_Codegeist_2026_Deck.pdf) ([editable PPTX](RepoScope_Codegeist_2026_Deck.pptx)) · **Atlassian Site:** [reposcope-dev.atlassian.net](https://reposcope-dev.atlassian.net) · **Forge UI Preview:** [reposcope-forge.vercel.app](https://reposcope-forge.vercel.app) · **Main Web App:** [repo-scope-nu.vercel.app](https://repo-scope-nu.vercel.app) · **Forge Remote API:** [reposope.onrender.com/api/health](https://reposope.onrender.com/api/health) · **Setup Guide:** [`docs/FORGE_SETUP.md`](docs/FORGE_SETUP.md)

RepoScope brings deterministic Tree-sitter code graphs, **3-hop blast radius simulation**, **Jira Work ↔ Code cross-link graphs**, **6-engine security + taint auditing**, and **Rovo Architect Agent / Atlassian MCP (`rovo:mcp`) tools** natively into Jira and Confluence via Atlassian Forge (`ari:cloud:ecosystem::app/1eec6763-2050-41c5-bdb8-ed782811deb8`).

![RepoScope for Atlassian — Graph-Grounded Forge Architecture](forge-architecture.png)

![RepoScope Jira-to-Code 3-Hop Blast Radius & 99.8% Context Savings](jira-blast-radius-hero.png)

---

## Core Engine Overview

> **Core v2.8 Demo:** [Watch on YouTube](https://youtu.be/zsLlan2SLMs?si=Esbc16LEIPBTud7L) · **Live App:** [repo-scope-nu.vercel.app](https://repo-scope-nu.vercel.app) · **Codegeist 2026 Deck:** [`RepoScope_Codegeist_2026_Deck.pdf`](RepoScope_Codegeist_2026_Deck.pdf)

RepoScope builds a high-fidelity **Tree-sitter polyglot code graph** from a local workspace or remote GitHub repository, serving a single shared knowledge index across four unified interfaces:

1. **The Interactive Architecture Canvas**: React Flow dependency graph, hierarchical collapsible MindMap V2, explainable 3-hop blast radius simulator, and multi-track architectural tour player.
2. **The Terminal CLI (`reposcope`, `reposcope-ai`)**: Zero-upload local live file watcher, instant graph indexer, inter-procedural security auditor, and MCP server runner.
3. **The Model Context Protocol (MCP) Server (`reposcope-mcp`, `npx reposcope-mcp`)**: Native tools and resources providing real-time code graph intelligence directly to Claude Desktop, Cursor, OpenCode, and autonomous agents.
4. **The Editor Extension (VS Code, Cursor, VSCodium)**: Live Activity Bar architecture mini-map, CodeLens caller counts, and status-bar blast radius risk gauges.

In local mode, **zero repository code is ever uploaded**. No cloud account, no personal access tokens, and no third-party telemetry.

![RepoScope — one code graph, four ways in](docs/assets/readme-hero.png)

---

## Architectural Philosophy: The Single Index

Understanding a complex codebase traditionally demands brute-force token consumption: an agent or engineer reads dozens of files, guesses call hierarchies, hallucinates interface boundaries, and re-computes blast radius on every commit.

RepoScope resolves this at the compiler level. By parsing code into an interconnected abstract syntax graph—with symbol-level call edges, inheritance chains, and inter-procedural data flows—RepoScope replaces brute-force LLM context with deterministic, graph-native queries.

```mermaid
graph TD
    subgraph Core ["RepoScope Core Engine (v2.8.0)"]
        TreeSitter["Polyglot Tree-Sitter Parsers (Python, TS/JS, Go, Rust)"] --> GraphStore["Memory/Disk Graph Store (.reposcope/index)"]
        GraphStore --> GraphAnalysis["Graph Analytics Engine (PageRank, SCC, Tarjan)"]
        GraphStore --> TaintEngine["Inter-Procedural Taint Engine (Cross-File Flow & CWE Tracking)"]
        GraphStore --> ImpactSim["Explainable 3-Hop Impact Simulator (Structural + Semantic + Historical)"]
    end

    subgraph APIs ["FastAPI + Forge Remote Backend (Render Free: reposope.onrender.com)"]
        APIsHealth["/api/health & /api/local/events (SSE)"]
        APIsTours["/api/tour/generate & /api/tour/export"]
        APIsOnboard["/api/onboard & /api/onboard/curriculum"]
        APIsHotspots["/api/metrics/hotspots & /api/metrics/compare"]
        APIsPR["/api/impact/pr & /api/pr/report"]
        APIsSim["/api/impact/analyze"]
        APIsSecurity["/api/security/scan & /api/security/sarif"]
        APIsScaffold["/api/scaffold & /api/scaffold/download-zip"]
        APIsForge["/api/forge/* (RS256 Forge Invocation Token JWKS Auth)"]
    end

    subgraph Frontends ["Unified Consumer Surfaces & $0 Deployment Topology"]
        ReactUI["Main Web App: frontend/ (Vercel Project #1: repo-scope)"]
        ForgeUI["Forge Custom UI: forge-app/ui/ (Atlassian Forge Cloud + Vercel Project #2: reposcope-forge)"]
        ForgeSurfaces["Atlassian Forge Surfaces: jira:projectPage, jira:issuePanel, macro, rovo:agent, rovo:mcp"]
        VSCodeExt["VS Code Extension (reposcope-2.8.0.vsix)"]
        NPX_MCP["Node NPX Runner (npx reposcope-mcp)"]
        CLI["Python Typer CLI (reposcope, reposcope-ai)"]
    end

    KeepAlive["24/7 Keep-Alive Cron (.github/workflows/keepalive.yml -> /api/health every 10m)"]

    Core --> APIs
    APIs --> ReactUI
    APIs --> VSCodeExt
    APIs --> NPX_MCP
    APIs --> CLI
    APIsForge --> ForgeUI
    ForgeUI --> ForgeSurfaces
    KeepAlive -.-> APIsHealth
```

Every surface reads the **exact same index**. A human inspecting a blast radius in the canvas, a terminal user running `reposcope security`, and an autonomous agent querying `reposcope-mcp` receive identical, mathematically consistent insights.

---

## Comprehensive Feature Matrix (V1.0 - V2.8)

### 1. Six-Engine Graph-Contextual Security Suite (V2.8)
Combines deep AST pattern matching with inter-procedural taint flow analysis into an offline, zero-hallucination security audit engine:
- **Engine 1: Cross-File Taint Engine**: Tracks tainted input sources (`request.args`, `request.json()`, `sys.argv`) across module imports and function calls into dangerous execution sinks (`subprocess.Popen`, `cursor.execute`, `eval`).
- **Engine 2: High-Entropy Secret Hunter**: Scans code and configs for credentials, private keys, and API tokens using Shannon entropy scoring ($H \ge 4.2$). Enforces strict `<redacted>` masking in memory, logs, and API payloads.
- **Engine 3: Offline Dependency CVE Scanner**: Scans manifest files (`pyproject.toml`, `requirements.txt`, `package.json`) against a curated local CVE database (FastAPI, aiohttp, cryptography, requests, etc.) without external network dependencies.
- **Engine 4: AST Injection Sink Detector**: Tree-sitter powered detection of unparameterized SQL formatting, shell interpolation (`shell=True`), code evaluation, and path traversal vulnerabilities.
- **Engine 5: Insecure Configuration Scanner**: Identifies wildcard CORS rules (`allow_origins=["*"]`), disabled TLS certificate checks (`verify=False`), and production debug flags.
- **Engine 6: Route Auth Bypass Guard**: Detects unauthenticated state-mutating HTTP endpoints (`POST`, `PUT`, `DELETE`, `PATCH`) missing authentication dependencies or authorization decorators.
- **Automated Remediation**: Generates non-destructive, AST syntax-verified Unified Diff patches.
- **OASIS SARIF 2.1.0 Export**: Full compliance for CI/CD pipelines, GitHub Code Scanning, and automated compliance gates.

### 2. Explainable 3-Hop Blast Radius Simulator (V2.8)
Predicts the cascading blast radius of proposed edits before writing a single line of code:
- **Hop 1 (Direct Dependents)**: Direct imports and immediate callers.
- **Hop 2 (Transitive Consumers)**: Second-order callers, services, and upstream managers.
- **Hop 3 (System Boundaries & Clients)**: External HTTP API endpoints, background workers, and event subscribers.
- **Git Co-Change Weighting**: Factors historical coupling into blast radius calculation:
  $$\text{CoChangeWeight}(u, v) = \frac{\text{Commits}(u \cap v)}{\sqrt{\text{Commits}(u) \cdot \text{Commits}(v)}}$$
- **Impacted Test Discovery**: Automatically identifies test suites covering the affected blast radius subgraph.

### 3. Symbol-Level PR Impact & Contract Diff (V2.7)
Goes beyond line diffs to detect semantic contract breaks across commits:
- **Tree-sitter Symbol Differencing**: Identifies deleted, renamed, or signature-modified functions, methods, and classes.
- **Breaking Change Detection**: Flags added mandatory parameters, changed return types, and removed public interface exports.
- **Automated GitHub PR Commenter**: Generates structured markdown summaries with risk tiers and symbol call chains directly on pull requests.

### 4. Hotspots, Bus Factor & Churn Time Machine (V2.7)
Correlates code graph topology with Git commit history to surface architectural risks before they cause production outages:
- **Risk Score Formula**:
  $$\text{Risk}(v) = \text{PageRank}(v) \times \ln(1 + \text{Churn}(v)) \times \frac{1}{\text{BusFactor}(v)}$$
- **Bus Factor Entropy**: Computes effective contributor count via Shannon diversity entropy:
  $$\text{BusFactor}(v) = \exp\left(-\sum_{i=1}^{k} p_i \ln p_i\right)$$
- **Git Churn Time Machine**: Compares git revisions (`HEAD~10..HEAD`) to highlight newly introduced coupling spikes and architectural drift.

### 5. Topological Student Onboarding & Interactive Code Katas (V2.7)
Converts the code graph into an optimal reading and learning order based on directed acyclic graph (DAG) dependencies:
- **Kahn's Topological Sorting**: Eliminates circular confusion by structuring files into logical tiers:
  - **Tier 1 (Foundations)**: Leaf primitives, data models, schemas, and pure utility functions.
  - **Tier 2 (Core Business Logic)**: Intermediate domain services consuming Tier 1 primitives.
  - **Tier 3 (Application Boundary)**: Controllers, HTTP routers, and CLI entry points.
  - **Tier 4 (Architecture & State)**: State management, application composition root, and lifecycle hooks.
- **Interactive Katas**: Self-evaluating architectural quizzes and code challenges with instant AST syntax verification badges (`✓ Correct!`).

### 6. Architectural Guided Tours & Agentic AI Assistant (V2.7 - V2.8)
- **Curated Tour Tracks**: Step-by-step interactive walkthroughs across key subsystems (`Request Lifecycle`, `Data Flow`, `Blast Radius`, `Onboarding Guide`).
- **Voice Narration**: Integrated OpenRouter TTS audio synthesis with browser Web Speech API fallback for hands-free codebase audio guides.
- **Agentic Tool Execution & Universal Action Cards**: Chat queries automatically dispatch RepoScope's deterministic tools (PR Bot, 6-Engine Security Audit, 3-Hop Impact Simulator, Graph Insights, Hotspots/Time Machine/Incidents, and Student Curriculum) via `backend/agent_dispatcher.py` across both SSE chat and Firebase Hybrid AI, emitting live tool provenance pills and one-click action cards (`[Run PR Bot]`, `[Launch Tour]`, `[Open Security Audit]`, `[Download SARIF]`, `[Switch to Mind Map]`, `[Open MCP Harness]`).
- **VS Code `.tour` Export**: Standard CodeTour JSON export compatibility.

### 7. Interactive Architecture Scaffolder (V2.6)
- **Deterministic Starter Kits**: Generates standard production architectures (Clean Architecture, Ports & Adapters, Modular Monolith, Microservice Core).
- **Non-Destructive Generation**: Generates typed boilerplate, architecture `README.md` documentation, and build manifests with visual previews and copy-paste terminal commands (`npx reposcope-mcp scaffold`).

### 8. Four-Mode Reverse Prompt Compiler (V2.6)
Compiles repository subgraphs into dense, high-signal prompt templates for AI coding agents:
- `context`: Comprehensive topological overview with structural dependencies.
- `rebuild`: Green-field reproduction specification detailing interfaces and invariants.
- `spec`: Formal API contracts and schemas for test-driven development.
- `feature`: Targeted context slice with deterministic 2-Hop Interface Closures without context window bloat.

### 9. Hierarchical MindMap V2 (V2.5)
Dynamic D3 hierarchical tree layout offering instant structural clarity:
- Seamless switching between Horizontal (Left-to-Right) and Vertical (Top-to-Bottom) layouts.
- Dynamic subtree expanding, collapsing, and directory-level clustering.
- Real-time search highlighting matching files and modules across deep directory nests.

### 10. Verified Chat Citations & Anti-Hallucination Guard (V2.5)
- Streams conversational answers with AST-verified file, symbol, and line-range citation pills.
- Verified citations receive green checkmarks and hover tooltips showing exact code ranges and confidence scores.
- Unverified/hallucinated symbols are flagged with warning badges to protect developer trust.

### 11. Multi-Mode Interactive Architecture Graph (V2.0)
- **Grouped by Module**: Large-repository view where top-level modules become cards with file drawers.
- **Architecture Clusters**: Color-coded categorization by layer (Client/UI, Backend/API, Storage/Data, External/Integrations, Compute/Workers).
- **Flat Inspection**: Every file and symbol node rendered with interactive pan, zoom, and search.
- **Git Churn Heatmap Overlay**: Real-time git commit activity heat signal overlaid onto topological nodes.
- **Small Repository View**: Full connectivity pyramid with PageRank centrality ranking.

### 12. Nine-Agent MCP Harness Configurator (V2.0)
Seamless one-click integration modal configuring RepoScope MCP across 9 major AI coding environments:
- **Claude Code** (`.mcp.json`)
- **Cursor** (`.cursor/mcp.json`)
- **VS Code** (`.vscode/mcp.json`)
- **Codex CLI** (`.codex/config.toml`)
- **Kiro** (`.kiro/settings/mcp.json`)
- **Antigravity** (`.agents/mcp_config.json`)
- **Windsurf** (`.devin/mcp_config.json`)
- **Cline** (`.roo/mcp.json`)
- **OpenCode** (`opencode.json`)

### 13. In-Browser Local Folder Preview (V2.0)
- Zero-upload directory inspection using Tree-sitter compiled to WebAssembly (WASM).
- Runs directly inside the browser using `window.showDirectoryPicker` with zero server communication.

### 14. BYOK Multi-Provider Engine (V1.0 - V2.0)
- Secure, memory-only key management for Groq, NVIDIA NIM, OpenAI, Anthropic, and OpenRouter.
- Multi-key rotation and zero disk persistence for high-security environments.

### 15. Firebase AI Logic Hybrid Inference (Nano <-> Cloud)
- **AST-Compressed On-Device AI**: Compresses repositories by up to ~99.8% into grounded PageRank AST subgraphs (or client-side `buildLocalGraphRepoMap()` in WASM browser mode) so Chrome Built-in AI (**Gemini Nano** via `InferenceMode.PREFER_ON_DEVICE`) answers repo questions, security triage (`Explain Locally`), and Student hints (`Get Hybrid Hint`) with **`0 B` uploaded**.
- **Seamless Cloud Fallback**: Automatically falls back to **Cloud Gemini** (`gemini-3.5-flash-lite` via `GoogleAIBackend`) when Gemini Nano is unavailable or switched in the TopBar telemetry pill.
- **App Check & Remote Config**: Protected with `ReCaptchaEnterpriseProvider` (plus localhost debug tokens) and dynamic Remote Config model resolution (`hybrid_cloud_model`).

---

## What the Graph Contains

RepoScope parses Python, TypeScript, TSX, JavaScript, Go, and Rust with Tree-sitter. It builds:

- **File nodes** for every indexed file in the workspace;
- **Symbol nodes** for functions, methods, classes, and interfaces;
- **`imports` edges** resolved against a module index, including relative and alias imports;
- **`calls` edges** resolved across files where the parser can see the target;
- **`contains` edges** between a file and its symbols;
- **`inherits` edges** between object-oriented classes and base classes;
- **`instantiates` edges** between factory functions and created objects.

On top of the graph:
- **PageRank centrality** ranks the structural importance of every file;
- **Dependency cycles** are identified with Tarjan strongly connected components (SCC);
- **Unreachable symbols** are calculated via static reachability analysis;
- **Git churn** feeds the hotspot and bus factor overlays;
- **Architecture rules** live in `.reposcope.yml` and are checked per import;
- **Blast radius** is evaluated via reverse breadth-first search (BFS).

---

## Measured Context Savings

Traditional AI coding assistants waste 90-99% of their context window reading unrelated files. RepoScope's graph-ranked topological pruning reduces context payloads by up to **99.8%**:

| Repository | Total Files | Graph Nodes | Raw Context | RepoScope Map | Token Reduction |
|---|---:|---:|---:|---:|---:|
| `psf/black` | 544 | 3,753 | 2,006,931 tokens | 7,926 tokens | **99.6%** |
| `Textualize/rich` | 582 | 2,649 | 2,971,154 tokens | 7,920 tokens | **99.7%** |
| `psf/requests` | 159 | 937 | 2,632,160 tokens | 3,989 tokens | **99.8%** |
| `pallets/click` | 207 | 2,256 | 537,806 tokens | 7,840 tokens | **98.5%** |
| `encode/httpx` | 154 | 1,365 | 348,904 tokens | 5,192 tokens | **98.5%** |

---

## Visual Feature Gallery

The following gallery showcases all **14 component-focused visual verification assets** of RepoScope v2.8.0, captured across our Playwright validation battery at **2x Retina resolution** (`deviceScaleFactor: 2`). For the complete catalog, see [`docs/SHOTS_GALLERY.md`](docs/SHOTS_GALLERY.md).

### 1. Interactive Architecture Graph Canvas
Dynamic visualizer rendering symbol-level nodes, import edges, architectural layer categorizations (Client/UI, Backend/API, Storage/Data, External/Integrations, Compute/Workers), and a real-time React Flow mini-map.

![Interactive Architecture Graph Canvas](docs/screenshots/v2/gallery/graph_interactive_view.png)

### 2. Student Onboarding Mode (Active Workspace)
TopBar student mode indicator glowing emerald green with pulsating badge. Displays the Kahn DAG topological learning path in the sidebar alongside highlighted entry points on the main architecture canvas.

![Student Mode Active View](docs/screenshots/v2/gallery/student_mode_active.png)

### 3. Verified Chat Citations with AST Hover Inspection
Conversational AI Assistant with anti-hallucination guardrails. Verified symbols receive green badges (`backend/main.py:20`) with instant hover preview tooltips revealing exact line ranges, symbol signatures, and confidence metrics, while unverified symbols are flagged with caution badges.

![Chat Verified Citations](docs/screenshots/v2/gallery/chat_verified_citations.png)

### 4. Nine-Agent MCP Harness Configurator Modal
Seamless one-click integration modal configuring RepoScope MCP across 9 major AI coding environments: Claude Code, Cursor, VS Code, Codex CLI, Kiro, Antigravity, Windsurf, Cline, and OpenCode. Previews `.mcp.json` configs and agent skills without modifying user files without consent.

![Agent Harness Configurator Modal](docs/screenshots/v2/gallery/agent_harness_modal.png)

### 5. Six-Engine Graph-Contextual Security Suite
The security dashboard displays deterministic findings categorized across all 6 engines (Taint, Secrets, CVEs, Injections, Configs, Auth), inter-procedural taint propagation flow diagrams, and syntax-verified unified diff patch remediation.

![Security Suite Panel](docs/screenshots/v2/gallery/security_suite_panel.png)

### 6. Explainable 3-Hop Blast Radius Simulator
Simulates the downstream propagation of proposed code changes across direct dependents (Hop 1), transitive consumers (Hop 2), and application boundary endpoints (Hop 3), surfacing affected test suites before commits.

![Impact Simulator Panel](docs/screenshots/v2/gallery/impact_simulator_panel.png)

### 7. Symbol-Level PR Impact & Contract Diff
Deep AST inspection comparing base and head revisions to identify breaking function and class signatures, caller blast radius, and automated PR review comment generation.

![PR Impact Symbols Panel](docs/screenshots/v2/gallery/pr_impact_symbols_panel.png)

### 8. Hotspots, Bus Factor & Churn Time Machine
Correlating PageRank graph centrality with commit churn and Shannon entropy author diversity to pinpoint architectural single points of failure.

![Metrics & Hotspots Panel](docs/screenshots/v2/gallery/metrics_hotspots_panel.png)

### 9. Topological Onboarding & Interactive Katas
Kahn's topological sort organizing repository dependencies into progressive learning tiers (Foundations, Business Logic, Application Boundaries) with interactive verification katas.

![Onboarding Tiers Panel](docs/screenshots/v2/gallery/onboarding_tiers_panel.png)

### 10. Architectural Guided Tours
Step-by-step codebase walkthroughs across 4 specialized execution tracks (`Request Lifecycle`, `Data Flow`, `Blast Radius`, and `Onboarding Guide`). Includes step navigation controls, node highlights, and one-click export to standard VS Code `.tour` JSON.

![Tour Tracks Panel](docs/screenshots/v2/gallery/tour_tracks_panel.png)

### 11. Universal Conversational Action Cards
Contextual action buttons embedded directly into the conversational assistant stream. Allows engineers to launch tours, trigger audits, or simulate blast radii directly from AI responses without navigating submenus.

![Chat Action Cards](docs/screenshots/v2/gallery/chat_tour_action_card.png)

### 12. Executable Clean Architecture Scaffolder
Scaffolds standard production architectures (Clean Architecture, Ports & Adapters, Modular Monolith) with live file tree inspection, boilerplate code preview, and CLI execution commands.

![Scaffold Modal](docs/screenshots/v2/gallery/scaffold_modal_code.png)

### 13. Four-Mode Reverse Prompt Compiler (Feature Slice)
Compiles repository subgraphs into 4 deterministic prompting modalities (`context`, `rebuild`, `spec`, and `feature`) for AI coding agents. Slices deterministic 2-Hop Interface Closures with contract tables and token budget estimation.

![Reverse Prompt Compiler](docs/screenshots/v2/gallery/rp_feature_mode.png)

### 14. Hierarchical MindMap V2
Collapsible D3 hierarchy providing dynamic Left-to-Right and Top-to-Bottom structural navigation with instant cluster search and category grouping.

![MindMap V2](docs/screenshots/v2/gallery/mm_v2_first_paint.png)

---

## Quick Start Guide

### Option 1: Local Mode CLI (Zero-Upload & 100% Offline)

```bash
# Clone and install in editable mode
git clone https://github.com/adityapatel5912/RepoScope.git
cd RepoScope
pip install -e .

# Launch RepoScope on any repository
cd /path/to/target/repo
reposcope run .
```

Open [http://127.0.0.1:4100](http://127.0.0.1:4100). The CLI starts the live file watcher, builds the graph index, and serves the UI. Edit any file in your editor, and the graph updates live without refreshing.

Other CLI commands:
```bash
reposcope index .                 # write the index, do not start a server
reposcope index . --format sqlite # alternate store format
reposcope mcp .                   # serve the index over MCP (stdio)
reposcope security .              # terminal security audit
reposcope security . --sarif      # export OASIS SARIF 2.1.0 to stdout
reposcope scaffold . --out ./app  # generate starter scaffold kit
```

### Option 2: Full-Stack Development (GitHub Loading, Chat, PR Bot)

```bash
git clone https://github.com/adityapatel5912/RepoScope.git
cd RepoScope
cp .env.example .env
# Add at least one LLM key to .env.

pip install -e ".[dev]"

# Terminal 1: Backend
cd backend
uvicorn main:app --reload --port 8000

# Terminal 2: Frontend
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Option 3: Model Context Protocol (MCP) Server

Connect RepoScope's code graph directly to Claude Desktop, Cursor, or OpenCode:

```bash
# Via Python runtime
reposcope-mcp --root /path/to/target/repo

# Or zero-install Node runner
npx reposcope-mcp --root /path/to/target/repo

# Streamable HTTP instead of stdio
reposcope-mcp --root /path/to/target/repo --http --port 8765
```

**Claude Desktop Configuration (`claude_desktop_config.json`):**
```json
{
  "mcpServers": {
    "reposcope": {
      "command": "npx",
      "args": ["reposcope-mcp", "--root", "/absolute/path/to/repo"]
    }
  }
}
```

### Option 4: VS Code / Cursor Extension

Install the packaged VSIX extension artifact directly into VS Code or Cursor:
```bash
code --install-extension extensions/vscode/reposcope-2.8.0.vsix
# or for Cursor:
cursor --install-extension extensions/vscode/reposcope-2.8.0.vsix
```

Provides live CodeLens caller counts, status bar blast radius risk gauges, and an in-editor mini-map connected to your local RepoScope daemon.

---

## Configuration & Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `OPENROUTER_API_KEYS` | Yes* | Primary LLM; comma-separate for rotation |
| `GROQ_API_KEYS` | Yes* | Secondary LLM; comma-separate |
| `NVIDIA_API_KEYS` | Fallback | Tertiary LLM; comma-separate |
| `Models_OPENROUTER` / `Models_GROQ` / `Models_NVIDIA` | No | Model overrides |
| `Base_URL_OPENROUTER` / `Base_URL_GROQ` / `Base_URL_NVIDIA` | No | OpenAI-compatible endpoints |
| `GITHUB_TOKENS` | Optional | Raises GitHub API limits; comma-separate |
| `OVSX_TOKEN` | Publish only | Open VSX publisher token; keep in gitignored `.env` |

\* At least one provider key is required for LLM-backed features (chat, tours, narrative). The graph visualizer, local mode, CLI, security engine, and MCP server run 100% offline without any keys.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 6, TypeScript (strict), React Flow, D3.js, Tailwind CSS, Lucide |
| **Backend** | Python 3.11+, FastAPI 0.115, SSE, httpx, GitPython, NetworkX, Uvicorn |
| **Parsing** | Tree-sitter: Python, TypeScript, TSX, JavaScript, Go, Rust |
| **Graph Algorithms** | PageRank centrality, Tarjan SCC cycles, Kahn DAG topological sort, reverse-BFS blast radius |
| **LLM & Voice** | OpenRouter → Groq → NVIDIA NIM rotation (plus BYOK), OpenRouter TTS, Web Speech API |
| **MCP** | Official Python MCP SDK, stdio + Streamable HTTP transport |
| **Extension** | VS Code Extension API, WebviewViewProvider, CodeLens, status bar |
| **Atlassian Forge** | Forge `nodejs22`, Jira (`projectPage`, `issuePanel`), Confluence (`macro`), Rovo (`rovo:agent`, `rovo:mcp`, 6 `action` tools), Forge Remote JWT/JWKS |
| **Deployment** | Render Free (`reposope.onrender.com`), Vercel (`repo-scope` & `reposcope-forge`), Atlassian Forge Cloud, Open VSX (extension) |

---

## Atlassian Forge & Rovo MCP (Codegeist 2026)

RepoScope ships a native Atlassian Forge app in [`forge-app/manifest.yml`](forge-app/manifest.yml) (App ID: `ari:cloud:ecosystem::app/1eec6763-2050-41c5-bdb8-ed782811deb8`, target test site: `https://reposcope-dev.atlassian.net`) connected to the Python engine via Forge Remote (`/api/forge/*`):

### 4 Atlassian Forge Surfaces (`forge-app/manifest.yml`)

- **Jira Project Control Plane (`jira:projectPage` — `reposcope-project-page`):** Toggle between **Code Graph (Bitbucket/GitHub)**, **Jira Work Graph** (Epics, Issues & Blockers via `/rest/api/3/search/jql`), and **Unified Jira ↔ Code Graph**, plus Hotspots/Bus Factor, Security & Taint diffs, and Onboarding Tiers.
- **Jira Issue Blast Radius (`jira:issuePanel` — `reposcope-issue-panel`):** Auto-matches files/symbols from the Jira issue, renders 3-Hop Blast Radius + Impacted Tests, and creates **Security Sub-tasks** or posts **Impact Brief Comments** in 1 click.
- **Confluence Architecture Macro (`macro` — `reposcope-arch-macro`):** Declared under `macro:` in `forge-app/manifest.yml`; embeds live Architecture Snapshots, Hotspots, and Onboarding Tiers in RFCs and docs.
- **Rovo Architect Agent & Atlassian MCP (`rovo:agent` — `reposcope-architect-agent` + `rovo:mcp` — `reposcope-mcp-server`):** Exposes 6 `action` tools (`get-architecture-overview`, `calculate-blast-radius`, `get-ast-skeleton`, `get-hotspots`, `diff-interface-contracts`, `scan-repo-security`) designed to pair with RepoScope's 5 open-source [`SKILL.md`](.agents/skills) packs.

### 3-Part Free ($0) Deployment Topology

1. **Main Web App (Vercel Project #1 — `repo-scope`):** [`frontend/`](frontend/vercel.json) deployed at `https://repo-scope-nu.vercel.app`, proxying `/api/*` to Render.
2. **Forge Custom UI & Standalone Preview (Atlassian Forge Cloud + Vercel Project #2 — `reposcope-forge`):** `forge-app/ui/` hosted natively inside Atlassian Forge for Jira/Confluence/Rovo (`forge deploy`), plus a standalone Vercel preview at [reposcope-forge.vercel.app](https://reposcope-forge.vercel.app) ([`forge-app/ui/vercel.json`](forge-app/ui/vercel.json)).
3. **FastAPI + Forge Remote Backend (Render Free — `reposope.onrender.com`):** Single Python backend ([`render.yaml`](render.yaml)) serving `/api/*` and `/api/forge/*` with RS256 Forge Invocation Token (JWKS) verification, kept warm 24/7 by our repo-owned keep-alive cronjob ([`.github/workflows/keepalive.yml`](.github/workflows/keepalive.yml) pinging `/api/health` every 10 minutes).

See [`docs/FORGE_SETUP.md`](docs/FORGE_SETUP.md) for deployment, Forge installation links, and judge testing steps.

---

## Documentation Index

| Document | Purpose |
|---|---|
| [**Forge & Codegeist 2026 Setup**](docs/FORGE_SETUP.md) | Atlassian Forge deployment, Jira/Confluence/Rovo setup, and `rovo:mcp` + `SKILL.md` guide. |
| [**Codegeist 2026 Pitch Deck**](RepoScope_Codegeist_2026_Deck.pdf) | Light-themed Codegeist 2026 architecture & pitch deck ([editable PPTX](RepoScope_Codegeist_2026_Deck.pptx)). |
| [**Architectural Walkthrough**](docs/WALKTHROUGH_V2.7_V2.8.md) | Comprehensive master walkthrough covering all V2.7 and V2.8 milestones (Phases 5-14A). |
| [**Visual Verification Gallery**](docs/SHOTS_GALLERY.md) | Catalog of all 14 high-resolution 2x Retina UI and feature screenshots. |
| [**API Specification**](docs/API.md) | Complete OpenAPI / FastAPI endpoint contracts, schemas, and payloads. |
| [**MCP Documentation**](docs/MCP.md) | Reference for Model Context Protocol tools and resources. |
| [**Architecture Guide**](docs/ARCHITECTURE.md) | Deep dive into parsers, graph builder, memory layouts, and event streams. |
| [**Contributing Guide**](CONTRIBUTING.md) | Local environment setup, test instructions, and contribution workflow. |
| [**Code of Conduct**](CODE_OF_CONDUCT.md) | Community pledge, standards, and reporting guidelines. |

---

## License

Licensed under the **Apache License, Version 2.0** ([LICENSE](LICENSE)).

---

## Acknowledgments

- Graph visual aesthetic inspired by **GitDiagram**.
- Reverse-prompt compilation idea inspired by **GitReverse**.
- Repository tree parsing format inspired by **Gitingest**.
