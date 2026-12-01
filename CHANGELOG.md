# Changelog

All notable changes to RepoScope are recorded here. Versions follow
[Semantic Versioning](https://semver.org/). The backend package and the CLI are
versioned together; the VS Code extension has its own version because it ships
on a separate marketplace.

## [Unreleased]

### Added

- **Agentic AI Assistant Tool Dispatcher across all RepoScope features.**
  - Added [`backend/agent_dispatcher.py`](backend/agent_dispatcher.py) and `POST /api/chat/agent-prepare` so natural-language queries in the AI Assistant directly execute RepoScope's deterministic tools (PR Bot `/api/pr/chat` & `/api/impact/pr`, 6-engine Security Scan, 3-hop Blast Radius Simulator, Graph Insights, Hotspots/Time Machine/Incidents, Student Curriculum, and Guided Tours) and surface live tool provenance badges and one-click action cards across both SSE chat and Firebase Hybrid AI.
  - Expanded [`backend/chat_actions.py`](backend/chat_actions.py) and [`frontend/src/App.tsx`](frontend/src/App.tsx) to trigger PR Bot runs, Mind Map / Graph view toggles, MCP Harness Configurator, and Reverse-Prompt modes directly from chat.
- **Firebase AI Logic Hybrid Inference (On-Device Gemini Nano + Cloud Fallback).**
  - Added [`frontend/src/api/firebaseHybridAI.ts`](frontend/src/api/firebaseHybridAI.ts) integrating `firebase/ai` (`GoogleAIBackend`, `InferenceMode.PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`), `firebase/app-check` (localhost debug token + production `ReCaptchaEnterpriseProvider`), and `firebase/remote-config` (`hybrid_cloud_model`, default `gemini-3.5-flash-lite`).
  - Added [`buildLocalGraphRepoMap()`](frontend/src/api/firebaseHybridAI.ts) and enabled `ChatPanel` in browser Tree-sitter WASM preview mode so pure in-browser folder analysis + on-device Gemini Nano run with zero backend uploads, plus seamless fallback when `/api/analysis/repo-map` is unavailable.
  - Added TopBar live hybrid telemetry pill & mode switcher, [`HybridRouteBadge.tsx`](frontend/src/components/HybridRouteBadge.tsx) provenance pills (`ON-DEVICE (Gemini Nano) · 0 B uploaded` vs `CLOUD FALLBACK`), 1-click *Explain Locally (Hybrid AI)* in `SecurityPanel.tsx`, and *Get Hybrid Hint* in `OnboardingPath.tsx`.
  - Added Playwright E2E coverage in [`frontend/tests/e2e/hybrid-ai.spec.ts`](frontend/tests/e2e/hybrid-ai.spec.ts) and updated CSP rules in `backend/main.py` and `frontend/vercel.json`.

### Changed

- Consolidated open-source release under **Apache License, Version 2.0** (`LICENSE`).

### Fixed

- **Student Onboarding & UI polish across `OnboardingPath.tsx`, `LeftPanel.tsx`, `TopBar.tsx`, and `git_history.py`.**
  - Fixed long backticked file paths overflowing Student Mode checkpoint cards, replaced raw backticks with inline code pills, eliminated truncated headers/tier titles, auto-scrolled Student Onboarding into view near the top of the sidebar, improved `backend/onboarding.py` module curation & per-file explanations, required all tier checkpoints before unlocking, and added Classic quiz explanations and clickable file focus.
  - Offset toast notifications below the TopBar, fixed `1280x800` TopBar overflow and Hybrid pill baseline alignment, fixed `TrackingPanel` / `SecurityPanel` / `HarnessModal` / `PreviewPane` / `MindMapToolbar` / `EmptyChat` layout clipping, and skipped binary/media files + cached `compute_hotspots` in `backend/git_history.py`.
  - Lifted `ReversePromptModal` and `ScaffoldModal` event handling to `App.tsx` so chat action cards work in both Graph and Mind Map views, and auto-expanded the sidebar when sidebar-bound chat actions are triggered.
  - Synced TopBar `Track` / `Incident` modes with `SecurityPanel` tabs and wrapped BYOK password inputs in `<form>` elements to eliminate browser DOM console warnings.
  - Wired `reposcope scaffold` in `cli/main.py` and `packages/reposcope-mcp/bin/reposcope-mcp.js` so `npx reposcope-mcp scaffold` executes deterministically, and added checkout `PYTHONPATH` fallback for zero-install runs.
  - Updated `backend/main.py` feature endpoints and `orchestrator.py` to reuse live watcher / cached graphs via `_resolve_graph_for_repo()`, and guarded local-mode `repo` names without `/` in `security_scan` and `repo_check` (caught during live Chrome DevTools QA).
  - Fixed `.github/workflows/pr-impact.yml` SARIF extraction to read `.sarif_doc` when present, made `citations.spec.ts` self-contained via fixture loading, and cleaned hardcoded local screenshot paths out of Playwright E2E specs.

## [2.8.0] — 2026-10-28

### Added

- **Churn, hotspots, bus factor, time machine & incident triage polish (Phase 10, V2.7).**
  Comprehensive repository risk analysis combining bounded git analytics with AST branch complexity:
  - Hotspot scoring: computes $H = \log_{10}(\text{churn} + 1) \times \text{complexity}$ across repository files with quadrant classification (Critical, Debt, Active, Stable).
  - Bus factor analysis: identifies single-point-of-failure vulnerabilities when a single author accounts for $\ge 80\%$ of commits on multi-commit modules.
  - Historical Time Machine: `GET /api/metrics/compare` analyzes diffs between commits/refs, reporting additions, deletions, modified files, and architectural drift callouts.
  - Incident triage timeline: structured event tracking and root cause classification (`GET /api/tracking/incidents`) with severity-graded triage recommendations.
  - Interactive TrackingPanel with mode switcher, quadrant summary cards, compare controls, and incident triage feed.

- **Topological student onboarding curriculum and graph-graded challenges (Phase 9, V2.7).**
  Deterministic 4-tier onboarding curriculum derived from Tarjan's Strongly Connected Components (SCC)
  condensation and topological DAG layering:
  - Partitions repository modules into 4 progressive tiers: Foundations & Leaf Utilities (Tier 1),
    Core Domain Models & Schemas (Tier 2), Application Services & Handlers (Tier 3), and Public APIs &
    System Entrypoints (Tier 4).
  - Graph-graded interactive challenges verify student comprehension directly against AST dependencies
    via `POST /api/onboard/verify-challenge`, providing instant targeted feedback and unlocking next tiers.
  - Dedicated curriculum surface via `GET /api/onboard/curriculum` and backward-compatible extensions
    to `POST /api/onboard`.
  - Frontend visual tier cards with lock/unlock indicators, interactive challenge solvers, and persistent
    progress tracking in `localStorage`.

- **Four deterministic guided tour tracks and universal chat action cards (Phase 8, V2.7).**
  Four deterministic code exploration tracks derived from the knowledge graph:
  - `request_lifecycle`: Traces the path from public HTTP entrypoints down to handlers and models.
  - `data_flow`: Follows the ingestion and transformation pipelines through stateful stores and schema definitions.
  - `change_impact`: Walks high-churn and blast-radius clusters highlighting regression-prone regions.
  - `onboarding`: Curates a gentle, dependency-ordered first-pass reading list for new contributors.
  - VS Code CodeTour export: `GET /api/tour/export?format=codetour` emits standard `.tour` JSON ready for the CodeTour extension.
  - Universal Chat Action Cards: SSE streaming emits structured `actions` payloads matching user intent (tour, onboarding, metrics, impact, security, scaffold, reverse-prompt) rendered as interactive chips directly beneath assistant responses.

- **Executable multi-file starter kit scaffolder (Phase 7, V2.6).**
  Deterministic multi-file starter kit generator producing 12–20 runnable files
  derived from the repository's detected stack (Python FastAPI/CLI, TypeScript React/Node,
  or generic fallback):
  - Emits real starter templates (`main.py`, `app/api.py`, `app/models.py`, `app/services.py`,
    `app/config.py`, `pyproject.toml`, `Makefile`, `tests/test_api.py`, `README.md`, `SCAFFOLD.md`,
    `.claude/CLAUDE.md`, `.agents/AGENTS.md`, and `.gitignore`).
  - Terminal bootstrap command generation (`npx reposcope-mcp scaffold --from <slug> --out ./app`).
  - Safe zip archive stream via `POST /api/scaffold/download-zip` and `POST /api/scaffold` with
    strict path traversal protections (`sanitize_rel_path`) that cleanly reject escapes while
    preserving dotfiles (`.env.example`, `.claude/CLAUDE.md`, `.agents/AGENTS.md`).
  - Zero-secret-leakage guarantees for `.env.example` emitting placeholder keys only.
  - Interactive UI modal with token estimates, file badges, terminal bootstrap banner with
    one-click copy, language indicators, and direct ZIP download.

- **Four-mode reverse-prompt compiler (Phase 6, V2.6).**
  Replaced the single generic reverse-prompt with a deterministic compiler emitting
  four blueprint modes directly from the knowledge graph:
  - `rebuild`: stack detection, topological build order via Tarjan's SCC cycle
    detection, API route surface, data models/schemas, environment configuration keys,
    and verification test commands.
  - `feature`: target node and self-contained 2-hop interface closure with contract
    signatures, isolating the target slice from unrelated files.
  - `spec`: multi-file blueprint bundle generating deterministic templates for
    `CLAUDE.md`, `AGENTS.md`, `llms.txt`, and `.kiro/specs/` (`architecture.md`,
    `requirements.md`, `design.md`, `tasks.md`).
  - `context`: token-budgeted skeleton context pack with deterministic token estimation
    matching the context compressor within 2%.
  Preserves backward compatibility on `POST /api/repo/reverse-prompt` (`prompt` matches `content`),
  and adds `POST /api/reverse-prompt` as an additive documented alias. Extended
  `frontend/src/components/ReversePromptModal.tsx` with dynamic mode switching tabs,
  token and file count badges, multi-file spec browser tabs, copy-to-clipboard, and
  markdown file downloads.

- **Verified chat citations (Phase 5, V2.6).**
  Deterministic AST verification for code citations emitted in chat responses.
  Every citation is checked against the repository index and file disk content;
  exact matches stay exact, near misses within 5 lines snap to the symbol range,
  ranges spanning multiple symbols are marked partial, and nonexistent paths are
  visibly unverified (`verified: false`). Added `GET /api/citation/verify` debug
  endpoint and final `citations` SSE event in `POST /api/chat/stream`. Frontend
  `CitationPill` component renders verified badges, code hover previews (confined
  strictly within the repository root), and expands the mind map on click to focus
  the cited file and symbol.

- **Context compression, AST skeleton, and delta sync (Phase 4).**
  Deterministic repository context packs via `GET /api/context/pack` and MCP
  tool `get_context_pack`. `detail=skeleton` extracts symbol declarations
  without bodies; `detail=full` enforces a strict per-symbol cap of 120 lines /
  12,000 characters. Content SHA-256 delta hash excludes volatile fields, providing an
  unchanged envelope when matching `since_hash`. Token-budgeted allocation
  (500 to 200,000 tokens) reports omitted files and reasons.
- **Five new MCP tools and three new resources.**
  Expanded the MCP surface to exactly 13 tools and 8 resources while preserving
  all existing tool names and URIs. New tools: `get_mindmap_hierarchy`,
  `get_ast_skeleton`, `get_context_pack`, `diff_interface_contracts`,
  `get_ranked_reading_path`. New resources: `reposcope://mindmap`,
  `reposcope://api-routes`, `reposcope://context-pack`.
- **Five canonical agent skills shipped.**
  `blast-radius-guard`, `zero-grep-architect`, `pr-contract-shield`,
  `onboarding-navigator`, `dead-code-surgeon`. Harness writes skills to
  `.claude/skills/<id>/SKILL.md` (Claude Code) and `.agents/skills/<id>/SKILL.md`
  (Antigravity). Interactive skill preview in frontend UI with `Ready` badges.
- **Optional TOON serialization & measured benchmark.**
  Lazily-loaded `format=toon` adapter via `reposcope[toon]` (`toon-format>=1.2,<2`)
  with kill-switch `REPOSCOPE_TOON=0`. Measured benchmark across 5 real repositories
  (`requests`, `flask`, `httpx`, `express`, `got`) measured a **median 39.1% token
  reduction** over compact JSON with 100% roundtrip fidelity. No unverified 85%
  token-saving claims.

- **v2.0 pitch deck** in PDF and editable PPTX form, linked from the README
  and the documentation index.
- **V2.5–V2.8 implementation plan and two-agent coordination board.** The
  plan is additive to the shipped v2.0 tree and keeps the existing graph,
  endpoints, extension, and provider chain.
- **Nine-agent harness configurator (Phase 3).** `GET /api/harness/agents`,
  `GET /api/harness/config`, `POST /api/harness/apply`, and
  `GET /api/harness/skills` generate and preview MCP configuration for Claude
  Code, Cursor, VS Code / Copilot, Codex CLI, Kiro, Antigravity,
  Windsurf / Devin, Cline / Roo, and OpenCode. Preview never writes. Apply is
  off unless `REPOSCOPE_HARNESS_APPLY=1`; existing files require a diff and
  `force`, JSON/TOML merges preserve unrelated keys, global paths are
  display-only, and absolute or escaping paths are rejected. The SKILL.md
  bodies are shipped in Phase 4.
- **Graph schema v2 (Phase 1).** `inherits`, `exports`, and `api_calls` edges
  now carry repository-relative evidence (file, 1-based line, confidence);
  files and symbols carry `pillar` and `role`, handlers carry their routes,
  and the graph exposes an `api_routes` table. Existing v1 node ids, edge
  meanings, endpoints, and MCP tool names are unchanged. The builder writes
  `schema_version: 2`; v1 graphs still load, and the JSON/SQLite stores
  preserve `metadata` and `api_routes` across a round trip.
- **Deterministic route, API-call, heritage, and alias resolution.** The
  parse cache is v3 and records routes, client calls, and class bases.
  tsconfig/jsconfig aliases are loaded with comments and trailing commas.
  Ambiguous targets are omitted rather than guessed. Incremental and full
  builds finalize through the same path, so their v2 graphs match.
- **Frozen mind-map contract.** `GET /api/mindmap` returns the
  `root → pillar → folder → file → symbol` projection with six
  server-classified pillars, deterministic pruning, and `truncated`/
  `omitted` counts. The Phase 2 vertical view is not part of this change.
- **API reference.** `docs/API.md` documents the graph schema, health
  payload, and the full mind-map contract.

### Fixed

- **UI polish for citations, mind map, and graph directory grouping.**
  Enhanced citation pill contrast in dark and Editorial cream themes. Fixed mind map layout spacing, card dimensions, smoothstep connector lines, and screen anchoring on expand/collapse so opening elements never zooms out or jumps. Fixed graph directory grouping to avoid collapsing repositories into a single root module.

- **CI is hermetic and green on every gate.** Endpoint tests resolve a
  synthetic provider instead of depending on a developer `.env`; the unit job
  fetches full history so co-change tests measure real commits; the MCP stdio
  harness keeps the pipe open until every response; and the QA harness owns
  the Playwright servers and isolates their process group, so cleanup cannot
  terminate the CI runner. CI run 40322052797 passes Python 3.11, Python 3.12,
  L2 contract, L3 journeys, frontend build, and extension.
- **CI baseline restored.** `backend/requirements.txt` now declares the
  numerical stack (`numpy`, `scipy`), the MCP server (`mcp>=1.29,<2`), the
  CLI/watcher (`typer`, `watchdog`), and `sse-starlette`. The previous
  clean Python 3.11 install failed 30 tests; it now passes all 343.
- **The L2 health contract now checks the right endpoint.** `/health` must
  return `"ok"` (liveness); `/api/health` must return `"healthy"` (the
  application contract). Installing the latest MCP 2.x is no longer
  possible by accident, so `mcp.server.fastmcp.FastMCP` cannot disappear
  during a deploy.
- **`/api/health` reports `schema_version` and the cached graph counts**
  without building a graph on the health path.
- **`/api/health` now reports `2.0.0`, matching `pyproject.toml`.** A new
  regression test fails if the health response and package version drift.
- **The production CSP allows the browser parser's WebAssembly** via
  `'wasm-unsafe-eval'` without re-enabling JavaScript `'unsafe-eval'`.
  Verified with the parser and all five grammars.
- **A refused folder picker no longer looks like a cancel.** `AbortError`
  stays quiet; denied or blocked access shows an actionable message.
- **A browser preview hides server-backed surfaces** (chat, Track/Incident,
  Student Mode, Insights, Repo Map, Security, Commit, Tour, Impact) so it
  cannot describe a different repository. The folder name no longer gets a
  server owner prefix.
- **Long Student Mode quiz text wraps instead of overflowing** its card.
- The extension docs now use the actual Explorer menu label:
  **RepoScope: Focus this node in the canvas**.

### Changed

- **License changed from MIT to the RepoScope Source-Available License 1.0.**
  The code is still available to read, run, modify, and use in your own
  projects, including internal business projects, but republishing,
  distributing, or commercially exploiting it requires written permission.
  RepoScope is no longer described as OSI Open Source. Releases already
  published under MIT — including Open VSX extension 2.0.1 and the existing
  `reposcope-2.0.1.vsix` — keep their MIT grants; those grants cannot be
  revoked. Bump the extension version before publishing the new terms.
- Final v2 verification recorded: **335 backend tests**, **20 extension tests**,
  native picker **75 files / 315 nodes / 310 edges**, local mode **348 files /
  1,863 nodes / 3,419 edges**, and VS Code **2.0.1** exercised in VS Code
  1.143.0. The four remaining manual checks stay separate and unchecked.
- Open VSX **2.0.1** is searchable with **288 downloads**; the namespace
  remains `verified:false`.

## [2.0.1] — 2026-10-22

The extension release that makes the Activity Bar view installable and quiet.

### Fixed

- **The Activity Bar map is declared as a webview.** `views["reposcope"].type`
  was missing, so VS Code treated the view as a tree view and never mounted
  the HTML. The extension now activates and shows the focus-first mini-graph.
- **The CodeLens asks once per document.** It no longer re-requests every
  caller list on each editor refresh.
- **The map lives where the documentation says it does** — the RepoScope
  Activity Bar container, not a floating panel.

### Changed

- Extension version `2.0.1`; rebuilt VSIX at
  `extensions/vscode/reposcope-2.0.1.vsix`.
- Extension tests: **20 passing** (`npm test`, no extension host required).

## [2.0.0] — 2026-10-22

The v2.0 release: one Tree-sitter index served by the canvas, the CLI, an MCP
server, and an editor extension.

### Added

- **Tree-sitter parser engine** for Python, TypeScript, TSX, JavaScript, Go,
  and Rust, with a shared `LanguageParser` interface, per-language queries, a
  graceful fallback to the previous JS/TS parser, and `line` information for
  every symbol.
- **Cross-file symbol resolution and `calls` edges**, including qualified and
  imported symbols. Static limits are documented: dynamic dispatch, reflection,
  and generated code can produce false negatives.
- **Graph intelligence**: PageRank centrality, in/out degree, strongly
  connected components for dependency cycles, unreachable-symbol estimates,
  git-churn hotspots, and reverse-BFS blast radius.
- **Local mode**: `reposcope run .`, `reposcope index .`, and `reposcope mcp .`
  over a local folder. The watcher re-parses changed files and pushes a fresh
  graph without a page reload. Nothing is uploaded; no GitHub account or PAT
  is required.
- **JSON and SQLite graph stores** behind a shared `GraphStore` interface.
  JSON is the default; SQLite is opt-in with `--format sqlite`.
- **Repo map** ranked by PageRank and bounded by a token budget, with measured
  context reductions committed under `benchmarks/results/`.
- **MCP server** with **8 tools** and **5 resources**, over **stdio** and
  **Streamable HTTP**. SSE is not offered.
  - Tools: `get_architecture_overview`, `calculate_blast_radius`,
    `get_dependency_lineage`, `explain_architectural_rule`, `get_repo_map`,
    `find_dependency_cycles`, `get_hotspots`, `find_unreachable_symbols`.
  - Resources: `reposcope://graph/summary`, `reposcope://hotspots`,
    `reposcope://repo-map`, `reposcope://dead-code`, `reposcope://cycles`.
- **VS Code / Cursor / VSCodium extension**: Activity Bar mini-graph, status
  bar blast-radius indicator, View Callers CodeLens, Explorer context menu,
  and the `reposcope://open` URI handler. It reads the backend over HTTP and
  never parses code itself.
- **Architecture as code**: shared rules in `backend/arch_rules.py`, served by
  `GET /api/arch/rules` and checked per import; project overrides in
  `.reposcope.yml`.
- **PR Bot 2.0 surfaces**: contract diffing for changed exported symbols,
  `POST /api/pr/chat`, `POST /api/pr/report`, SARIF output, and the merge-gate
  path.
- **Canvas modes**: grouped-by-module view for large repositories, a module
  drawer that lists every file, architecture clusters, flat inspection mode,
  churn overlay, fit-to-view with toolbar clearance, and honest labelling for
  browser-parsed previews.
- **Documentation set** for the shipped product: architecture, features,
  development, deployment, QA, troubleshooting, runbooks, demo script,
  handoff, verification checklist, screenshot index, and this changelog.

### Changed

- The graph is built once in the backend and read by every surface. The canvas,
  MCP tools, and extension no longer maintain separate interpretations of the
  same repository.
- Large repositories are grouped by top-level module by default. Small
  repositories still render the full connectivity pyramid.
- The local CLI is the recommended first-run path. A PyPI package named
  `reposcope` currently resolves to an unrelated older project, so the
  supported install is from this checkout with `pip install -e .`.
- The MCP client template is `docs/reposcope-mcp.json`; the working OpenCode
  configuration is `opencode.json` at the repository root.

### Fixed

- MCP startup no longer wedges when `git` is slow or absent; a git timeout is
  reported instead of hanging the server.
- Indexing skips browser-QA artifacts, and the watcher shares the same skip
  list.
- A stale graph is never served after the active repository changes.
- Import resolution handles relative, alias, and unqualified imports that the
  repository does not name explicitly.
- Duplicate `__init__` symbol ids are disambiguated with a deterministic line
  suffix.
- The canvas fit accounts for the floating toolbar, the sticky header, the
  legend, and the drawer, so nodes are not painted underneath them.
- Mojibake introduced by a Windows-1252 round-trip is repaired and guarded by
  an encoding test.

### Known limitations

- The native folder picker requires a human in the OS dialog; Playwright can
  verify the panel but cannot select a folder.
- The browser preview has imports and symbols but no cross-file symbol
  resolution. The UI labels it as a preview.
- Open VSX search visibility waits on publisher email verification. The VSIX
  is published and installable.
- The VS Code Marketplace requires an Azure DevOps publisher PAT; it is not
  published there yet.
- One OpenCode `read_mcp_resource` bridge stalled on
  `reposcope://graph/summary` and returned an unknown message ID. Direct stdio
  reads and tool calls work. The limitation is documented in
  [`docs/VERIFICATION_CHECKLIST.md`](docs/VERIFICATION_CHECKLIST.md).
- Visual-regression baselines, the WebGL tier, `kuzu`, monorepo cross-package
  edges, the ownership overlay, and the critical-path panel remain open.

## [1.0.0] — 2026-09-26

### Added

- Initial public release.
- Architecture graph with a layered dagre layout.
- Conversational Q&A with file, function, and commit citations (SSE streaming).
- Conversational Code Tours with step badges and progress.
- What-If Impact Analysis with blast-radius rings and a legend.
- Repository tracking for commits, PRs, issues, and releases on demand.
- Reverse Build Prompt.
- File tree with GitIngest-style formatting and single-file download.
- Graph export to PNG and SVG.
- BYOK for GitHub private repositories, stored in memory only.
- Multi-key API rotation (OpenRouter → Groq → NVIDIA NIM).
- Health endpoint with uptime, memory, and key counts.
- One-click demo repositories.
- Render and Vercel deployment configurations.
