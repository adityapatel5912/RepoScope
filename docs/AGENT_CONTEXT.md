# RepoScope — Complete Agent Context & Feature Inventory

> **Purpose:** Self-contained reference for AI coding, QA, documentation, and video-production agents (e.g., Bob / OpenCode). Every major capability of RepoScope is documented equally with verified file paths, entry points, API surfaces, and live deployment details.

---

## 1. Deployment & Repository Identity

| Artifact | Value |
| --- | --- |
| **Live Frontend (Vercel)** | `https://repo-scope-nu.vercel.app/` (proxies `/api/*` to Render backend) |
| **Live Backend (Render)** | `https://reposope.onrender.com/api/health` (`v2.8.0`) |
| **Repository** | `https://github.com/adityapatel5912/RepoScope` (`main`) |
| **License** | `Apache-2.0` |
| **Firebase Project** | `addix-scholars` (Firebase AI Logic + App Check reCAPTCHA Enterprise + Remote Config) |
| **Pitch Deck** | `RepoScope_Pitch_Deck.pptx` / `RepoScope_Pitch_Deck.pdf` |

### Key Architectural Constraint (CSP & Proxy)
- `frontend/vercel.json` configures Content Security Policy (`connect-src`) and `/api/:path*` rewrites to Render.
- In production, browser requests to backend endpoints **must** go through same-origin `/api/...` (handled by `frontend/src/api/client.ts`); direct browser `fetch("https://reposope.onrender.com/...")` is blocked by CSP.

---

## 2. Equal Feature Inventory (All Capabilities)

### A. Polyglot AST Parsing & Dependency Graph Engine
- **What it does:** Parses Python, TypeScript/JavaScript, Go, Rust, Java, and C/C++ repositories using Tree-sitter into a persisted NetworkX `DiGraph` + SQLite `GraphStore` (`files`, `symbols`, `imports`, `calls`, `routes`, `schemas`).
- **Key files:** `backend/graph_builder.py`, `backend/graph_store.py`, `backend/graph_analysis.py`, `backend/symbol_resolver.py`, `backend/parse_cache.py`, `backend/parsers/`.
- **UI & API:** `frontend/src/components/GraphView.tsx`, `GraphControls.tsx`, `FileTree.tsx`, `InsightsPanel.tsx`; `/api/graph`, `/api/insights`, `/api/cycles`, `/api/dead-code`.
- **Graph Analytics:** Strongly Connected Components (Tarjan), PageRank centrality, cycle detection, unreachable-symbol estimation, and git churn overlay.

### B. PageRank AST Context Compression (`RepoMap`)
- **What it does:** Compresses multi-million-token repositories by **~99.94%** (e.g., `5.9M` raw tokens → `3,500` or `1,600` AST map tokens) using PageRank + token-budgeted `RepoMap` formatting so small-context on-device models (Chrome Gemini Nano) can reason over whole repositories.
- **Key files:** `backend/graph_analysis.py`, `backend/context_compressor.py`, `backend/api/routers/analysis.py` (`/api/analysis/repo-map?budget=8000`), `frontend/src/components/RepoMapPanel.tsx`.

### C. Six-Pillar Hierarchical Mind Map V2
- **What it does:** Organizes the repository into 6 architectural pillars (*Frontend & UI*, *Backend & Core*, *Data & Models*, *Infrastructure & Delivery*, *Tests & Fixtures*, *Docs & Knowledge*) with `TB` (Vertical) / `LR` (Horizontal) layouts, expand/collapse, outline drawer, and symbol/file search.
- **Key files:** `backend/mindmap_v2.py`, `backend/api/routers/mindmap.py`, `frontend/src/components/MindMapView.tsx`.

### D. Firebase Hybrid AI (`PREFER_ON_DEVICE` ↔ Cloud Fallback) & Quota Guard
- **What it does:** Routes AI inference through Firebase AI Logic:
  1. **On-Device First (`Auto Hybrid`):** Uses Chrome's built-in **Gemini Nano** (`LanguageModel` Prompt API) with `0 B uploaded` externally, unlimited local calls, and a `1,600`-token on-device AST budget.
  2. **Cloud Fallback (`gemini-3.5-flash-lite`):** Escalates cleanly via `GoogleAIBackend` when Nano is unavailable or Cloud mode is selected (`3,500`-token AST budget), protected by **reCAPTCHA Enterprise App Check** (domain-locked to `repo-scope-nu.vercel.app`, `localhost`, `127.0.0.1`) and **Firebase Remote Config**.
  3. **Client-Side Quota & Rate Limiting:** Protects the owner's Firebase quota via persisted `localStorage` cooldown (`5s` default), hourly (`12`) and daily (`30`) Cloud caps, in-flight request lock, and `429`/`RESOURCE_EXHAUSTED` backoff — while **never** rate-limiting on-device Gemini Nano.
- **Key files:** `frontend/src/api/firebaseHybridAI.ts`, `frontend/src/components/HybridRouteBadge.tsx`, `frontend/src/components/TopBar.tsx`.

### E. Agentic AI Assistant Chat & Deterministic AST Citation Verifier
- **What it does:** Answers repo architecture, incident/root-cause, and change-tracking questions across modes (`Understand`, `Incident`, `Track`) with streaming output, deterministic AST grounding, and automatic tool execution across all RepoScope engines (PR Bot, 6-engine Security Scan, 3-hop Impact Simulator, Graph Insights, Hotspots/Time Machine/Incidents, Student Curriculum, and Guided Tours) via `POST /api/chat/agent-prepare` and `/api/chat/stream`.
- **Citation Verification:** Parses `file:line` and `file:start-end` ranges, snaps near-misses within 5 lines to AST symbols, marks verified pills in emerald (`100% VERIFIED`) and nonexistent paths in amber, and renders an unclipped **Portal Hover Card** (`createPortal(..., document.body)`) with code preview and click-to-focus node jumping.
- **Key files:** `frontend/src/components/ChatPanel.tsx`, `frontend/src/components/CitationPill.tsx`, `backend/agent_dispatcher.py`, `backend/chat_actions.py`, `backend/citation_verifier.py`, `backend/api/routers/pr_chat.py`.

### F. Pure Browser WASM Local Folder Mode
- **What it does:** Analyzes a user's local folder directly inside the browser using `web-tree-sitter` WASM + `buildLocalGraphRepoMap()` with zero backend uploads.
- **Key files:** `frontend/src/components/LocalFolderPanel.tsx`, `frontend/src/wasm/` (local parser & graph builder).

### G. 6-Engine Deterministic Security Suite & "Explain Locally"
- **What it does:** Scans repositories offline across 6 deterministic engines (*Cross-File Taint Flow*, *Entropy Secrets Scanner*, *Offline Dependency CVEs*, *Injection Sinks*, *Insecure Config / CORS*, *Auth Bypass*), exports **OASIS SARIF 2.1.0**, and provides 1-click **"Explain Locally (Hybrid AI)"** remediation guidance via Gemini Nano so private findings never leave the browser.
- **Key files:** `backend/security_scanner.py`, `backend/taint.py`, `frontend/src/components/SecurityPanel.tsx`.

### H. Explainable 3-Hop Impact Simulator & PR Bot
- **What it does:** Computes direct (Hop 1) and transitive (Hop 2–3) blast radius for any modified file, scores risk (`0–10`, e.g., `CRITICAL · 10/10`), surfaces exposed API boundaries, flags downstream test gaps, and generates PR review comment previews / contract diffs.
- **Key files:** `backend/impact_analyzer.py`, `backend/contract_diff.py`, `frontend/src/components/ImpactPanel.tsx`.

### I. Topological Student Onboarding & Interactive Tutoring
- **What it does:** Uses Tarjan SCC condensation + Kahn topological sorting to sequence a codebase into 4 progressive tiers (*L1 Foundations*, *L2 Core Domain*, *L3 Services*, *L4 Entrypoints*), paired with graph-graded checkpoints, Classic quiz mode, and **"Get Hybrid Hint"** tutoring via Gemini Nano.
- **Key files:** `backend/onboarding.py`, `frontend/src/components/OnboardingPath.tsx`.

### J. Guided Code Tour & Voice Narration
- **What it does:** Generates step-by-step architectural walkthroughs (*Request*, *Data Flow*, *Impact*, *Onboard*) and plays narrated tours with browser speech synthesis fallback.
- **Key files:** `frontend/src/components/TourPanel.tsx`.

### K. BYOK External AI Keys, GitHub PAT Commit, & Repo Tracking
- **What it does:** Allows optional user-supplied keys (Groq, OpenRouter, Gemini) in `AIKeyPanel.tsx`, in-memory GitHub PAT commits in `CommitPanel.tsx`, and live repository change tracking / diff inspection in `TrackingPanel.tsx` and `LoadingStepper.tsx`.
- **Key files:** `frontend/src/components/AIKeyPanel.tsx`, `CommitPanel.tsx`, `TrackingPanel.tsx`, `TopBar.tsx`.

### L. Agent Harness, Reverse Prompt, Scaffolding, MCP Server, CLI & VS Code Extension
- **Reverse Prompt & Scaffold:** Generates structured specs, feature prompts, and rebuild scaffolds (`ReversePromptModal.tsx`, `ScaffoldModal.tsx`).
- **Agent Harness & MCP:** Exposes RepoScope graph/impact/security tools via MCP (`docs/MCP.md`, `backend/api/routers/harness.py`, `HarnessModal.tsx`).
- **CLI & IDE:** Python CLI (`cli/`, `pyproject.toml`), Editor URI deep-linking (`EditorSettings.tsx`), and VS Code extension (`extensions/vscode/`).

---

## 3. UI & Interaction Layout Map (For Demo / QA Agents)
- **Top Bar (`TopBar.tsx`):** Repo loader / demo presets, Mode tabs (`Graph`, `Mind Map`, `Understand`, `Incident`, `Track`, `Student`), Hybrid route selector (`Auto Hybrid`, `On-Device Nano`, `Cloud Fallback`), AI Key & Local Folder triggers.
- **Left Sidebar (`LeftPanel.tsx`):** Context-sensitive tools depending on active mode:
  - *Model / BYOK*, *Commit*, *Code Tour*, *What-If Impact* (note: `Analyze` button stays disabled until a file path is entered into the input), *Security Suite*, *Tracking*, *Repo Insights*, *Agent Context (`RepoMapPanel`)*.
- **Main Canvas:** React Flow architecture graph (`GraphView.tsx`) or Six-Pillar Mind Map (`MindMapView.tsx`) + bottom **AI Assistant (`ChatPanel.tsx`)** + **Status Bar (`StatusBar.tsx`)**.

---

## 4. Verified Test & Benchmark Baseline
- **Backend (`pytest`):** `591` passed checks (`cd backend && python -m pytest -q`)
- **Frontend E2E (`Playwright`):** `37` end-to-end journeys (`frontend/tests/e2e/`)
- **VS Code Extension:** `20` unit tests (`extensions/vscode/`)
- **AST Compression:** `99.94%` (`5.9M` raw tokens → `3.5k` / `1.6k` AST map tokens)
