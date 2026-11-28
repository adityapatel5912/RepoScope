# Handoff

**Current release:** package **2.8.0**, local extension **2.8.0** (Open VSX currently serves **2.0.1**).
**State:** code complete for the v2.8.0 scope; documentation synchronized; automated checks recorded below. The four manual release checks remain open.
**License:** Apache License, Version 2.0 (`Apache-2.0`) — see [`LICENSE`](../LICENSE).

## What exists

| Path | Contents |
|---|---|
| `backend/` | FastAPI app, Tree-sitter parsers, graph builder/store, local watcher, analysis, 6-engine security suite, taint engine, impact simulator, reverse-prompt compiler, scaffolder, MCP server |
| `frontend/` | React + Vite + TypeScript canvas, Mind Map V2, chat with AST citations & action cards, impact, tours, Student Mode, security suite, harness configurator |
| `cli/` | `reposcope` (`run`, `index`, `mcp`, `security`, `scaffold`, `version`) and `reposcope-mcp` entry points |
| `packages/reposcope-mcp/` | Node NPX wrapper (`npx reposcope-mcp`) |
| `extensions/vscode/` | VS Code / Cursor / VSCodium extension, version 2.8.0 (`reposcope-2.8.0.vsix`) |
| `docs/` | Current documentation, screenshots, QA report, verification checklist |
| `RepoScope_v2.8_Pitch_Deck.pdf` / `.pptx` | Approved 14-slide v2.8 pitch deck, PDF preview and editable source |
| `scripts/` | QA and maintenance scripts |
| `benchmarks/` | Repo-map & TOON token-saving benchmarks and committed results |

## Run it

### Local mode

```bash
python -m cli.main run . --port 4100 --no-open
```

Health: <http://127.0.0.1:4100/api/health>
Canvas: <http://127.0.0.1:4100>

### Full stack

```bash
# Terminal 1
cd backend && uvicorn main:app --reload --port 8000

# Terminal 2
cd frontend && npm install && npm run dev
```

### MCP

```bash
cd backend
python -m mcp_server.server --root ..
```

## Current verification

Verified in this session (`2026-11-28`):

- backend pytest: **587 passed, 1 skipped** (`cd backend && python -m pytest -q`);
- Python bytecode & environment: `python -m compileall -q backend cli` clean, `python -m pip check` clean ("No broken requirements found");
- Playwright E2E harness (`python scripts/qa.py`): **36 passed in 4.3m** (including `hybrid-ai.spec.ts` covering On-Device Nano `0 B uploaded`, Cloud Fallback, Security "Explain Locally", Student "Get Hybrid Hint", and client-side `buildLocalGraphRepoMap` fallback on 503; J22 50k traversal: `95.5ms` descendants / `89.2ms` ancestors);
- live Chrome DevTools QA against local server (`127.0.0.1:4100`, 657 files / 2,871 nodes / 5,020 edges): verified live Firebase AI Logic Cloud Fallback (`gemini-3.5-flash-lite` + App Check debug token JWT exchange -> `HTTP 200`, `2335ms`, `99.94%` AST reduction, clickable AST citation, zero console errors) plus Security Suite, Impact, Harness, Student onboarding, and Mind Map V2;
- frontend TypeScript & Vite build (`npx tsc --noEmit && npm run build`): clean (11.74s);
- VS Code extension tests (`extensions/vscode` `npm test`): **20/20 passed**.
- health contract: `/api/health` returns **2.8.0**, matching `pyproject.toml`.

The remaining manual checks are:

- Cursor/VSCodium extension testing;
- Open VSX namespace verification and the verified badge;
- Render redeployment showing version 2.0.0;
- VS Code Marketplace publishing (Azure DevOps PAT).

The authoritative list is
[`VERIFICATION_CHECKLIST.md`](VERIFICATION_CHECKLIST.md). Do not mark an item
complete without evidence. Agent-run evidence is in
[`QA_REPORT.md`](QA_REPORT.md#agent-run-evidence--2026-10-25).

## Architecture in one paragraph

A repository is parsed by Tree-sitter into file and symbol nodes with
`imports`, `calls`, and `contains` edges. The graph is written to
`.reposcope/graph.json`. PageRank, SCC cycles, reachability, hotspots, and
blast radius run over that snapshot. The FastAPI canvas, the MCP server, and
the extension all read the same index. Local mode watches the folder and pushes
re-index events to the browser. LLM features are optional and use the
OpenRouter → Groq → NVIDIA chain.

## Key constraints

- Local mode must not make outbound requests.
- The browser folder preview must stay labelled as a preview; it has no
  cross-file symbol resolution.
- The Open VSX listing is searchable; the namespace is still `verified:false`,
  so the verified badge and stable ranking are not guaranteed.
- The VS Code Marketplace needs an Azure DevOps PAT.
- The health endpoint must report **2.0.0**; Render still runs the old
  `1.0.0` build until a deploy is approved.
- The hackathon branch (`feat/buildhybridai-firebase`) is licensed under the OSI-approved **Apache-2.0** license (`LICENSE`).
- The already-published extension **2.0.1** and the existing
  `reposcope-2.0.1.vsix` were released under MIT. Those grants cannot be
  revoked. The source tree and future builds use the source-available license;
  bump the extension version before publishing the new terms.
- Some MCP clients have a resource-read bridge issue; the server's direct
  stdio reads and tool calls work.
- Do not commit `.env`, `.reposcope/`, `node_modules/`, or build output.
- The working tree is committed locally only. Do not push, deploy, or publish
  without explicit instruction.

## Where to look next

| Question | Document |
|---|---|
| How does it work? | [ARCHITECTURE.md](ARCHITECTURE.md) |
| What ships? | [FEATURES.md](FEATURES.md) |
| What is verified? | [QA_REPORT.md](QA_REPORT.md) |
| What is still manual? | [VERIFICATION_CHECKLIST.md](VERIFICATION_CHECKLIST.md) |
| How do I run/publish it? | [DEVELOPMENT.md](DEVELOPMENT.md), [DEPLOYMENT.md](DEPLOYMENT.md) |
| How do I present it? | [v2.8 pitch deck](../RepoScope_v2.8_Pitch_Deck.pdf), [editable PPTX](../RepoScope_v2.8_Pitch_Deck.pptx) |
| What is still planned? | [ROADMAP_V2.md](ROADMAP_V2.md) |
