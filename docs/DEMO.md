# RepoScope v2.8.0 — three-minute demo

A current walkthrough for the v2.8.0 release. The graph, Mind Map V2, local mode,
6-engine security audit, reverse-prompt compiler, scaffolder, and MCP server
work without an LLM key; chat citations and LLM narratives use `.env` or BYOK.

## Before recording

- Local server: `python -m cli.main run . --port 4100 --no-open`
- Browser: Chrome or Edge at <http://127.0.0.1:4100>, **1600x900**, 100% zoom
- A second terminal for `reposcope-mcp` / `reposcope security .`
- A second window with VS Code (`reposcope-2.8.0.vsix`) open on the same repo
- Close extra tabs and panels; clear chat; confirm `http://127.0.0.1:4100/api/health` is 200

If the graph is still indexing, wait for the file/node counts to settle before
recording. Do not record a spinner.

---

## 0:00–0:15 — Hook

**On screen:** the loaded architecture canvas.

**Say:** “Every developer inherits a codebase and spends days learning its shape.
AI agents have the same problem, except they burn millions of tokens re-reading
flat files every time they ask. RepoScope builds one Tree-sitter code graph and
gives it to both humans and agents.”

---

## 0:15–0:45 — Local mode, Graph & MindMap V2

**Action:** show the terminal banner, then the **Local mode** badge and grouped
module cards. Click **backend** to open the module drawer, close it, then
switch TopBar to **Mind Map** (`TB` → `LR`, expand a pillar → folder → file → symbol).

**Say:** “This is RepoScope inspecting itself locally—zero uploads, no tokens,
watching the folder live across Python, TypeScript, JS, Go, and Rust. In the
Graph view, modules group into PageRank-ranked cards. Switch to Mind Map V2
for a deterministic six-pillar tree you can explore down to individual symbols.”

---

## 0:45–1:15 — Verified Chat Citations & Action Cards

**Action:** ask a repository question in chat (e.g., “How does `graph_store.py`
work, and what breaks if I change it?”). Hover a green verified citation pill
(`backend/main.py:...`) to show the AST preview, then click an emitted Action Card.

**Say:** “Every code citation in chat is verified against the AST index—green
badges show exact line previews and jump straight to your editor. Context-aware
Action Cards launch tours, impact simulations, or security audits in one click.”

---

## 1:15–1:45 — 3-Hop Blast Radius, Hotspots & PR Impact

**Action:** run **What-If Impact** on `graph_store.py` (showing Hop 1/2/3 & test
gaps), and briefly flip **Track** (`Hotspots` / `Time Machine`).

**Say:** “Before editing a shared module, the 3-hop simulator shows direct
callers, transitive consumers, API boundaries, and missing test coverage—while
Hotspots and Time Machine surface git churn and bus-factor risks.”

---

## 1:45–2:10 — 6-Engine Security Suite & Reverse-Prompt / Scaffold

**Action:** open **Security Suite**, click **Run 6-Engine Audit** (show taint
trace + AST-verified diff patch + **SARIF** button), and flash **Build Prompt**
(`Feature Slice`) / **Scaffold**.

**Say:** “The offline 6-engine security suite traces cross-file taint flows,
flags secrets, CVEs, injections, config drift, and auth gaps, drafts verified
unified diffs, and exports OASIS SARIF 2.1.0.”

---

## 2:10–2:40 — 9-Agent MCP Harness & VS Code Extension

**Action:** open **Connect AI agent** (show 9 agents & 5 skills), switch to
terminal (`python -m mcp_server.server --root .`), then switch to VS Code
showing **Activity Bar mini-map**, **status-bar risk**, and **View Callers** CodeLens.

**Say:** “This is the exact same index over MCP—13 tools and 8 resources—cutting
repo context by up to 99.8% across 9 coding agents, while the VS Code extension
puts live caller counts and blast-radius risk right inside your editor.”

---

## 2:40–3:00 — Close

**Say:** “One index, four surfaces: Canvas, CLI, MCP, and Editor. Local-first,
deterministic, and ready in one command. That is RepoScope.”

**On screen:** full-canvas pull-back with quickstart commands.

---

## What not to claim

- Do not say the browser preview has full cross-file resolution.
- Do not say the extension is in the VS Code Marketplace; it is on Open VSX (`2.0.1` live; `2.8.0` `.vsix` local).
- Do not claim the Open VSX namespace is verified (`verified:false`).
- Do not say every language is parsed; the supported set is Python, TypeScript/TSX, JavaScript, Go, and Rust.
