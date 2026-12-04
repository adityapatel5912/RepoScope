# Codegeist 2026 RepoScope Audit & Atlassian Forge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Audit and eliminate production blockers in RepoScope (`v2.8.0`), then build and deploy a 100% free Atlassian Forge app (`jira:projectPage`, `jira:issuePanel`, `confluence:macro`, `rovo:agent`, `rovo:mcp`, 6 `action` tools) connected to RepoScope's FastAPI engine via Forge Remote on the `codegeist-2026` branch.

**Architecture:** Forge (`nodejs22`) hosts the Custom UI (`forge-app/ui/` via `@forge/bridge`), project settings in Forge Storage, Jira issue actions (`asUser().requestJira`), and Rovo Agent/MCP declarations (`forge-app/manifest.yml`). All heavy code-graph, 3-hop blast-radius, hotspot, and 6-engine security computations run in RepoScope's existing Python FastAPI engine on Render (`plan: free`) behind Forge Invocation Token (`FIT`) JWKS authentication and a `repo_url`-isolated LRU cache pool (`backend/forge_repo_pool.py`).

**Tech Stack:** Atlassian Forge (`@forge/cli`, `@forge/api`, `@forge/resolver`, `@forge/bridge`), Node.js 22 + TypeScript, React 18 + Vite + Tailwind + React Flow / D3, Python 3.12 + FastAPI + PyJWT (`PyJWT[crypto]`) + Tree-sitter + NetworkX, `pytest`, `node --test`.

**Spec:** [docs/superpowers/specs/2026-12-01-codegeist-2026-forge-design.md](../specs/2026-12-01-codegeist-2026-forge-design.md)

## Global Constraints

- **Branch isolation:** All Codegeist 2026 work must stay on the dedicated `codegeist-2026` branch (`main` remains untouched until explicitly merged).
- **100% Free (\$0) stack:** No paid Render tier, no paid databases, no paid LLM keys required; core graph/blast-radius/security/hotspot tools are 100% deterministic, and Rovo uses the judge site's built-in LLM.
- **No breaking changes to existing surfaces:** Existing `/api/*` endpoints, local CLI (`reposcope run .`), VS Code extension, and `reposcope-mcp` stdio/HTTP server must keep passing existing `pytest` suites.
- **Forge platform limits:** `forge-app/manifest.yml` <= 200 KB, Forge runtime `nodejs22`, Custom UI bundled statically (max 100 MB per resource), and sharing link must come from an unlicensed/unsubmitted Forge app ID so judges can install it directly.
- **Deadline:** Devpost submission, public `< 5 min` YouTube demo, and working Forge installation link due **December 22, 2026 at 8:00 PM UTC**.

## Review Focus

- **Cold-start & timeout on Render free tier:** Render sleeps after 15 min of inactivity (`502/503/504` or 30–60s first-byte delay); Forge `invokeRemote` and Custom UI must surface a non-error `{ wakingUp: true }` state and auto-retry rather than crashing Jira panels.
- **Concurrent multi-tenant repo isolation:** Two judges or two Jira projects querying different repositories simultaneously must never read or overwrite each other's graph or cloned worktree (pinned by concurrent `forge_repo_pool` tests).
- **SSRF & malicious repo URL validation:** `repo_url` passed from Jira project config or Rovo actions must reject non-HTTPS schemes, `file://`, localhost/private IPs, and non-GitHub/Bitbucket hosts before invoking `git clone`.
- **Unauthenticated / forged Forge Remote requests:** Requests to `/api/forge/*` without a valid Atlassian FIT JWT (`iss="forge/invocation-token"`, `aud=FORGE_APP_ID`) must fail closed (`401`) whenever `FORGE_DEV_BYPASS` is not explicitly enabled in non-production.
- **Zero-match Jira issue text:** When a Jira issue summary/description mentions no valid file path or symbol in the linked repo, `/api/forge/issue/impact` must degrade gracefully to top project hotspots + candidate file picker instead of returning `404` or empty error screens.

---

### Task 1: Baseline Audit & Dependency Lock (`requirements.txt`, `pyproject.toml`, `repo_loader.py` Bitbucket support)

**Files:**
- Modify: `backend/requirements.txt:1-35`
- Modify: `pyproject.toml:40-73`
- Modify: `backend/repo_loader.py:64-105`
- Test: `backend/tests/test_forge_repo_url_audit.py`

**Interfaces:**
- Consumes: `backend/repo_loader.load_repo(url: str, user_token: str | None = None) -> dict`
- Produces: `backend/repo_loader.validate_public_git_url(url: str) -> str` (normalizes and validates `https://github.com/...` and `https://bitbucket.org/...` URLs, rejecting non-HTTPS/private/local targets)

- [ ] **Step 1: Write the failing test**

```python
import pytest
from repo_loader import validate_public_git_url


def test_validate_public_git_url_accepts_github_and_bitbucket():
    assert validate_public_git_url("https://github.com/adityapatel5912/RepoScope.git") == (
        "https://github.com/adityapatel5912/RepoScope"
    )
    assert validate_public_git_url("https://bitbucket.org/atlassian/forge-starter") == (
        "https://bitbucket.org/atlassian/forge-starter"
    )


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "file:///etc/passwd",
        "http://127.0.0.1:8000/repo",
        "https://localhost/owner/repo",
        "https://169.254.169.254/latest/meta-data",
        "https://evil.example.com/owner/repo",
        "https://github.com/onlyowner",
    ],
)
def test_validate_public_git_url_rejects_unsafe_or_malformed(bad_url):
    with pytest.raises(ValueError):
        validate_public_git_url(bad_url)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_forge_repo_url_audit.py -v`
Expected: FAIL with `ImportError: cannot import name 'validate_public_git_url' from 'repo_loader'`

- [ ] **Step 3: Implement `validate_public_git_url(url: str) -> str`, update `repo_loader.load_repo` shallow depth option, and add `PyJWT[crypto]>=2.8.0` to `backend/requirements.txt` and `pyproject.toml`**

In `backend/repo_loader.py`, add `validate_public_git_url(url: str) -> str` using `urllib.parse.urlparse` allowing only `https` (or bare `github.com/` / `bitbucket.org/` normalized to `https://`), host in `{"github.com", "bitbucket.org"}`, and at least 2 path segments (`owner/repo`), stripping trailing `/` and `.git`. Update `backend/requirements.txt` and `pyproject.toml` to include `PyJWT[crypto]>=2.8.0`. Also run `pytest backend/tests/test_health.py` to confirm baseline health contract (`version == 2.8.0`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_forge_repo_url_audit.py backend/tests/test_health.py -v`
Expected: PASS (all cases green)

- [ ] **Step 5: Commit**

```bash
git add backend/requirements.txt pyproject.toml backend/repo_loader.py backend/tests/test_forge_repo_url_audit.py
git commit -m "chore(audit): add PyJWT dep and safe GitHub/Bitbucket URL validator"
```

---

### Task 2: Forge Invocation Token (FIT) Verification Middleware (`backend/forge_auth.py`)

**Files:**
- Create: `backend/forge_auth.py`
- Test: `backend/tests/test_forge_auth.py`

**Interfaces:**
- Consumes: `PyJWT` (`jwt`, `PyJWKClient`), `os.getenv("FORGE_APP_ID")`, `os.getenv("FORGE_DEV_BYPASS")`, `os.getenv("ENVIRONMENT")`
- Produces:
  - `ForgeContext` dataclass (`app_id: str`, `installation_id: str | None`, `principal_id: str | None`, `cloud_id: str | None`)
  - `verify_forge_token(authorization: str | None) -> ForgeContext` (FastAPI dependency raising `HTTPException(401)` on missing/invalid FIT)

- [ ] **Step 1: Write the failing test**

```python
import time
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

import forge_auth


def _make_rsa_keypair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return private_key, private_key.public_key()


def test_verify_forge_token_rejects_missing_header(monkeypatch):
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/test-app")
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(None)
    assert exc.value.status_code == 401


def test_verify_forge_token_accepts_valid_rs256_fit(monkeypatch):
    priv, pub = _make_rsa_keypair()
    app_id = "ari:cloud:ecosystem::app/test-app"
    monkeypatch.setenv("FORGE_APP_ID", app_id)
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setattr(forge_auth, "_get_signing_key", lambda _token: pub)

    token = jwt.encode(
        {
            "iss": "forge/invocation-token",
            "aud": app_id,
            "iat": int(time.time()),
            "exp": int(time.time()) + 120,
            "app": {"id": app_id, "installationId": "inst-1"},
            "context": {"cloudId": "cloud-1"},
            "principal": "user-1",
        },
        priv,
        algorithm="RS256",
    )
    ctx = forge_auth.verify_forge_token(f"Bearer {token}")
    assert ctx.app_id == app_id
    assert ctx.installation_id == "inst-1"
    assert ctx.cloud_id == "cloud-1"


def test_verify_forge_token_rejects_wrong_audience(monkeypatch):
    priv, pub = _make_rsa_keypair()
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/expected")
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setattr(forge_auth, "_get_signing_key", lambda _token: pub)

    token = jwt.encode(
        {
            "iss": "forge/invocation-token",
            "aud": "ari:cloud:ecosystem::app/other",
            "exp": int(time.time()) + 120,
        },
        priv,
        algorithm="RS256",
    )
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(f"Bearer {token}")
    assert exc.value.status_code == 401


def test_forge_dev_bypass_blocked_in_production(monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/test-app")
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(None)
    assert exc.value.status_code == 401
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_forge_auth.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'forge_auth'`

- [ ] **Step 3: Implement `ForgeContext`, `_get_signing_key`, and `verify_forge_token` in `backend/forge_auth.py`**

Use `jwt.PyJWKClient("https://forge.cdn.prod.atlassian-dev.net/.well-known/jwks.json", cache_keys=True)` inside `_get_signing_key(token)`, verify `RS256` with `issuer="forge/invocation-token"`, `audience=expected_app_id`, `leeway=5`, and fail closed (`401`) if `FORGE_APP_ID` is unset or `ENVIRONMENT == "production"` even when `FORGE_DEV_BYPASS=1`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_forge_auth.py -v`
Expected: PASS (4/4)

- [ ] **Step 5: Commit**

```bash
git add backend/forge_auth.py backend/tests/test_forge_auth.py
git commit -m "feat(forge): add Atlassian FIT JWKS verification middleware"
```

---

### Task 3: Multi-Tenant `repo_url` Graph Pool (`backend/forge_repo_pool.py`)

**Files:**
- Create: `backend/forge_repo_pool.py`
- Test: `backend/tests/test_forge_repo_pool.py`

**Interfaces:**
- Consumes: `repo_loader.validate_public_git_url`, `repo_loader.REPO_CACHE`, `graph_builder.build_graph_from_repo`
- Produces:
  - `PooledRepo` dataclass (`repo_url: str`, `local_path: str`, `graph: dict`, `loaded_at: float`)
  - `RepoPool(max_entries: int = 8, ttl_seconds: int = 1800)` with `get_or_load(repo_url: str, force_refresh: bool = False) -> PooledRepo` and `clear() -> None`
  - Module singleton `forge_pool: RepoPool`

- [ ] **Step 1: Write the failing test**

```python
import threading
import forge_repo_pool as pool_mod


def test_repo_pool_isolates_multiple_repos_and_caches(tmp_path, monkeypatch):
    calls = []

    def fake_clone(url: str, dest):
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "app.py").write_text("def run():\n    return 1\n", encoding="utf-8")
        calls.append(url)

    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    monkeypatch.setattr(pool_mod, "_clone_shallow", fake_clone)

    pool = pool_mod.RepoPool(max_entries=2, ttl_seconds=600)
    r1 = pool.get_or_load("https://github.com/org/alpha")
    r2 = pool.get_or_load("https://github.com/org/beta")
    r1_cached = pool.get_or_load("https://github.com/org/alpha")

    assert r1.local_path != r2.local_path
    assert r1_cached is r1
    assert calls == ["https://github.com/org/alpha", "https://github.com/org/beta"]
    assert len(r1.graph.get("nodes", [])) > 0


def test_repo_pool_evicts_lru_and_is_thread_safe(tmp_path, monkeypatch):
    def fake_clone(url: str, dest):
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "mod.py").write_text("def x(): pass\n", encoding="utf-8")

    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    monkeypatch.setattr(pool_mod, "_clone_shallow", fake_clone)

    pool = pool_mod.RepoPool(max_entries=2, ttl_seconds=600)
    pool.get_or_load("https://github.com/org/one")
    pool.get_or_load("https://github.com/org/two")
    pool.get_or_load("https://github.com/org/three")
    assert len(pool._entries) == 2

    errors = []

    def worker(idx: int):
        try:
            pool.get_or_load(f"https://github.com/org/repo-{idx % 2}")
        except Exception as exc:
            errors.append(exc)

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert errors == []
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_forge_repo_pool.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'forge_repo_pool'`

- [ ] **Step 3: Implement `RepoPool` and `forge_pool` in `backend/forge_repo_pool.py`**

Keyed by normalized URL from `validate_public_git_url(repo_url)` using an `OrderedDict` protected by per-URL locks + a pool lock, shallow-cloning with `git clone --depth=20` into `REPO_CACHE / "forge" / sha1[:12]` so it never modifies global `repo_tracker` state.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_forge_repo_pool.py -v`
Expected: PASS (2/2)

- [ ] **Step 5: Commit**

```bash
git add backend/forge_repo_pool.py backend/tests/test_forge_repo_pool.py
git commit -m "feat(forge): add thread-safe multi-repo LRU graph pool"
```

---

### Task 4: Forge Remote API Router (`backend/api/routers/forge.py`)

**Files:**
- Create: `backend/api/routers/forge.py`
- Modify: `backend/api/__init__.py:16-38`
- Test: `backend/tests/test_forge_router.py`

**Interfaces:**
- Consumes:
  - `forge_auth.verify_forge_token`
  - `forge_repo_pool.forge_pool`
  - `impact_analyzer.compute_blast_radius`
  - `security_scanner.scan_repo_files`, `security_scanner.generate_security_patch`
  - `taint.scan_repository`
  - `git_history.collect_churn`, `git_history.churn_to_api`
  - `onboarding.build_topological_curriculum`
  - `mindmap.build_mindmap`
  - `mcp_server.tools` (`architecture_overview`, `blast_radius`, `ast_skeleton`, `hotspots`, `diff_interface_contracts`)
- Produces:
  - `POST /api/forge/project/overview`
  - `POST /api/forge/issue/impact`
  - `POST /api/forge/graph`
  - `POST /api/forge/jira/graph`
  - `POST /api/forge/security`
  - `POST /api/forge/mcp/{tool_name}`

- [ ] **Step 1: Write the failing test**

```python
from fastapi.testclient import TestClient
import main
from forge_repo_pool import PooledRepo


def _sample_repo(tmp_path):
    (tmp_path / "auth.py").write_text(
        "def verify_token(tok):\n    return tok == 'ok'\n", encoding="utf-8"
    )
    (tmp_path / "routes.py").write_text(
        "from auth import verify_token\n\ndef login():\n    return verify_token('x')\n",
        encoding="utf-8",
    )
    (tmp_path / "test_auth.py").write_text(
        "from auth import verify_token\n\ndef test_ok():\n    assert verify_token('ok')\n",
        encoding="utf-8",
    )
    from graph_builder import build_graph_from_repo

    graph = build_graph_from_repo(str(tmp_path))
    return PooledRepo(
        repo_url="https://github.com/org/sample",
        local_path=str(tmp_path),
        graph=graph,
        loaded_at=1.0,
    )


def test_forge_endpoints_require_auth_when_bypass_off(monkeypatch):
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/test")
    client = TestClient(main.app)
    res = client.post("/api/forge/project/overview", json={"repo_url": "https://github.com/org/sample"})
    assert res.status_code == 401


def test_forge_issue_impact_matches_mentioned_file_and_handles_zero_match(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr("api.routers.forge.forge_pool.get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res = client.post(
        "/api/forge/issue/impact",
        json={
            "repo_url": pooled.repo_url,
            "issue_summary": "Refactor verify_token in auth.py",
            "issue_description": "Update token validation logic",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["matched_target"] is not None
    assert "auth.py" in body["matched_target"]
    assert body["blast_radius"]["total_impacted"] >= 1

    # Zero-match graceful fallback (never 404)
    res_empty = client.post(
        "/api/forge/issue/impact",
        json={
            "repo_url": pooled.repo_url,
            "issue_summary": "Fix typo in onboarding copy",
            "issue_description": "No code file mentioned here",
        },
    )
    assert res_empty.status_code == 200
    empty_body = res_empty.json()
    assert empty_body["matched_target"] is None
    assert len(empty_body["candidate_files"]) >= 1


def test_forge_mcp_dispatch_executes_deterministic_tools(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr("api.routers.forge.forge_pool.get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res = client.post(
        "/api/forge/mcp/calculate-blast-radius",
        json={"repo_url": pooled.repo_url, "target_file": "auth.py", "depth": 3},
    )
    assert res.status_code == 200
    assert res.json()["available"] is True


def test_forge_jira_graph_builds_issue_hierarchy_and_code_cross_links(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr("api.routers.forge.forge_pool.get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res = client.post(
        "/api/forge/jira/graph",
        json={
            "repo_url": pooled.repo_url,
            "project_key": "PROJ",
            "issues": [
                {
                    "key": "PROJ-1",
                    "summary": "Harden auth.py token verification",
                    "status": "In Progress",
                    "issue_type": "Story",
                    "parent_key": None,
                    "links": [{"type": "blocks", "target_key": "PROJ-2"}],
                },
                {
                    "key": "PROJ-2",
                    "summary": "Update login in routes.py",
                    "status": "To Do",
                    "issue_type": "Task",
                    "parent_key": "PROJ-1",
                    "links": [],
                },
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    edge_types = {e["type"] for e in body["edges"]}
    assert {"blocks", "parent_of", "touches"} <= edge_types
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_forge_router.py -v`
Expected: FAIL with `404 Not Found` because `/api/forge/*` is not registered yet

- [ ] **Step 3: Create `backend/api/routers/forge.py` and register `forge.router` in `backend/api/__init__.py`**

Implement:
- `extract_issue_candidates(graph: dict, summary: str, description: str, explicit_target: str | None) -> tuple[str | None, list[str]]` matching file paths, basenames, and symbol labels against graph nodes.
- `build_jira_code_graph(graph: dict, project_key: str, issues: list[dict]) -> dict` emitting Jira issue nodes (`jira_issue`), linked code file/symbol nodes (`file`/`symbol`), Jira hierarchy/blocker edges (`parent_of`, `blocks`, `relates_to`), and cross-silo `touches` edges so the UI can toggle between **Code Graph (Bitbucket/GitHub)**, **Jira Work Graph**, and **Unified Jira ↔ Code Graph**.
- All 6 `/api/forge/*` POST routes protected by `Depends(verify_forge_token)`, wrapping synchronous graph/scan calls in `asyncio.to_thread(...)`, returning `400` on invalid `repo_url` (`ValueError`) and returning `200` with `candidate_files` when zero matches are found in `/issue/impact`.
- `POST /api/forge/mcp/{tool_name}` supporting all 6 actions: `get-architecture-overview`, `calculate-blast-radius`, `get-ast-skeleton`, `get-hotspots`, `diff-interface-contracts`, and `scan-repo-security`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_forge_router.py backend/tests/test_health.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/api/routers/forge.py backend/api/__init__.py backend/tests/test_forge_router.py
git commit -m "feat(forge): add /api/forge router for Jira, Confluence, and Rovo MCP"
```

---

### Task 5: Forge App Manifest, Resolvers & Rovo Actions (`forge-app/`)

**Files:**
- Create: `forge-app/package.json`
- Create: `forge-app/tsconfig.json`
- Create: `forge-app/manifest.yml`
- Create: `forge-app/src/issueMatcher.ts`
- Create: `forge-app/src/remote.ts`
- Create: `forge-app/src/jiraActions.ts`
- Create: `forge-app/src/jiraGraph.ts`
- Create: `forge-app/src/index.ts`
- Test: `forge-app/tests/remote.test.ts`
- Test: `forge-app/tests/issueMatcher.test.ts`

**Interfaces:**
- Consumes: `@forge/api`, `@forge/resolver`, `/api/forge/*` endpoints on Render via `invokeRemote("reposcope-api", ...)`
- Produces:
  - `callRepoScopeRemote(invoker, path, body)` returning `{ ok: true, data }` or `{ ok: false, wakingUp: true, message }` on `502/503/504`/network timeout
  - `fetchProjectIssuesJql(requestJira, projectKey)` calling `POST /rest/api/3/search/jql` with `fields: ["summary", "status", "issuetype", "parent", "issuelinks", "description"]`
  - `buildSubtaskPayload(projectKey, parentKey, finding)` and `buildIssueBriefAdf(impact)` for `@forge/api` Jira REST v3 calls
  - `manifest.yml` declaring `app.compatibility` (`jira: required: true`, `confluence: required: false`), `jira:projectPage`, `jira:issuePanel`, `confluence:macro`, `rovo:agent`, `rovo:mcp`, and 6 `action` modules

- [ ] **Step 1: Write the failing tests**

Write Node built-in `node:test` tests (run via `node --experimental-strip-types --test` or compiled TS) in `forge-app/tests/remote.test.ts` and `forge-app/tests/issueMatcher.test.ts` asserting:
1. `callRepoScopeRemote` translates `502`/`503`/`504` responses into `{ ok: false, wakingUp: true }` without throwing.
2. `buildSubtaskPayload` produces a valid Jira issue payload with `parent: { key: parentKey }`, `issuetype: { name: "Sub-task" }`, and redacted security details.
3. `normalizeJqlIssues` extracts `key`, `summary`, `status`, `parent_key`, and directional `links` (`blocks`, `relates_to`) from `/rest/api/3/search/jql` responses.
4. `resolveProjectRepoConfig` falls back to `DEFAULT_DEMO_REPO` (`https://github.com/adityapatel5912/RepoScope`) when Forge Storage has no repo configured yet.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd forge-app && npm test`
Expected: FAIL (missing `forge-app` files)

- [ ] **Step 3: Scaffold `forge-app/` (`package.json`, `tsconfig.json`, `manifest.yml`, `src/*.ts`)**

- Include `app.runtime.name: nodejs22`, `app.compatibility` (`jira: required: true`, `confluence: required: false`), `app.rovo` (`tag: reposcope`, `description <= 100 chars`), `remotes: [{ key: reposcope-api, baseUrl: https://reposope.onrender.com, operations: [compute] }]` (confirm actual Render URL before deploy).
- Declare `jira:projectPage`, `jira:issuePanel`, `confluence:macro`, `rovo:agent`, `rovo:mcp`, and the 6 `action` modules (`get-architecture-overview`, `calculate-blast-radius`, `get-ast-skeleton`, `get-hotspots`, `diff-interface-contracts`, `scan-repo-security`).
- Implement resolver handlers (`getProjectConfig`, `saveProjectConfig`, `getProjectOverview`, `getIssueImpact`, `getGraph`, `getJiraCodeGraph`, `getSecurityScan`, `createSecuritySubtask`, `postIssueImpactComment`) plus Rovo action handlers in `src/index.ts`.

- [ ] **Step 4: Run tests and TypeScript typecheck to verify they pass**

Run: `cd forge-app && npm install && npm run typecheck && npm test`
Expected: PASS (0 TS errors, all tests green)

- [ ] **Step 5: Commit**

```bash
git add forge-app/package.json forge-app/tsconfig.json forge-app/manifest.yml forge-app/src forge-app/tests
git commit -m "feat(forge): add Forge manifest, Jira/Confluence modules, Rovo MCP, and resolvers"
```

---

### Task 6: Forge Custom UI (`forge-app/ui/`) — Project Control Plane, Issue Panel & Confluence Macro

**Files:**
- Create: `forge-app/ui/package.json`
- Create: `forge-app/ui/tsconfig.json`
- Create: `forge-app/ui/vite.config.ts`
- Create: `forge-app/ui/index.html`
- Create: `forge-app/ui/src/main.tsx`
- Create: `forge-app/ui/src/App.tsx`
- Create: `forge-app/ui/src/bridge.ts`
- Create: `forge-app/ui/src/components/ProjectControlPlane.tsx`
- Create: `forge-app/ui/src/components/IssueImpactPanel.tsx`
- Create: `forge-app/ui/src/components/ConfluenceArchMacro.tsx`
- Create: `forge-app/ui/src/components/ColdStartBanner.tsx`
- Test: `forge-app/tests/uiState.test.ts`

**Interfaces:**
- Consumes: `@forge/bridge` (`view.getContext()`, `invoke(...)`), resolver names from `forge-app/src/index.ts`
- Produces: Static build output in `forge-app/ui/dist` referenced by `resources: [{ key: reposcope-ui, path: ui/dist }]` in `forge-app/manifest.yml`

- [ ] **Step 1: Write the failing test**

In `forge-app/tests/uiState.test.ts`, test the pure context router `selectSurfaceFromModuleKey(moduleKey: string)` mapping `reposcope-project-page -> "project"`, `reposcope-issue-panel -> "issue"`, `reposcope-arch-macro -> "macro"`, and retry backoff calculation `nextWakeupDelayMs(attempt: number)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd forge-app && npm test`
Expected: FAIL (`Cannot find module '../ui/src/surfaceRouter'`)

- [ ] **Step 3: Build `forge-app/ui/` with `base: "./"` in Vite (required for Forge Custom UI iframe assets)**

- Route cleanly via `view.getContext()` (`moduleKey`):
  - **Project Page:** Repo URL bar (`Use Demo Repo` 1-click button + custom **GitHub or Bitbucket** URL, plus optional public Bitbucket workspace repo lookup), graph mode switcher (**Code Graph [Bitbucket/GitHub]** | **Jira Work Graph [Epics, Issues & Blockers]** | **Unified Jira ↔ Code Graph**), and tabs for **MindMap**, **Hotspots & Bus Factor**, **6-Engine Security & Remediation Diffs** (with 1-click "Create Jira Bug" button), and **Topological Onboarding Path**.
  - **Issue Panel:** Auto-matched file/symbol selector, **3-Hop Blast Radius** tree (Direct -> Transitive -> Boundaries), **Impacted Tests**, **Bus Factor Warning**, plus **"Create Sub-task"** and **"Post Impact Brief Comment"** buttons.
  - **Confluence Macro:** Clean Architecture Snapshot + Top Hotspots + Onboarding Tier card for RFCs/docs.
  - **ColdStartBanner:** Automatically detects `{ wakingUp: true }` and polls every 5s (up to 60s) with clear status.

- [ ] **Step 4: Build Custom UI & run tests**

Run: `cd forge-app && npm test && cd ui && npm install && npm run build`
Expected: PASS; `forge-app/ui/dist/index.html` generated under 100 MB limit

- [ ] **Step 5: Commit**

```bash
git add forge-app/ui forge-app/tests/uiState.test.ts
git commit -m "feat(forge-ui): add Custom UI for Jira Project Page, Issue Panel, and Confluence Macro"
```

---

### Task 7: Open-Source `SKILL.md` + `rovo:mcp` Integration Docs & Full Verification

**Files:**
- Create: `docs/FORGE_SETUP.md`
- Modify: `README.md` (add Codegeist 2026 / Atlassian Forge + `rovo:mcp` + `SKILL.md` section)

**Interfaces:**
- Consumes: `.agents/skills/*/SKILL.md`, `forge-app/manifest.yml`, `backend/api/routers/forge.py`
- Produces: Step-by-step judge & developer deployment guide (`forge register`, `forge deploy -e production`, `forge install`, Sharing link, Render `FORGE_APP_ID` env config, Rovo MCP + `SKILL.md` pairing)

- [ ] **Step 1: Verify existing backend test suite + Forge tests + Custom UI build**

Run:
- `pytest backend/tests/ -v`
- `cd forge-app && npm run typecheck && npm test`
- `cd forge-app/ui && npm run build`
Expected: All unit/API tests and production builds pass without regression.

- [ ] **Step 2: Author `docs/FORGE_SETUP.md` and update `README.md`**

Include exact commands for free deployment:
1. Render deploy (`codegeist-2026` branch -> `render.yaml`, set `FORGE_APP_ID` env var, verify `GET /api/health` returns `version: "2.8.0"`).
2. `cd forge-app && forge register && forge deploy -e production && forge install`.
3. Developer Console -> Distribution -> Sharing (on an unlicensed app ID) to copy the Devpost judge install link.
4. How to attach `.agents/skills/*.md` alongside RepoScope's `rovo:mcp` server.

- [ ] **Step 3: Commit docs**

```bash
git add docs/FORGE_SETUP.md README.md
git commit -m "docs(forge): add Codegeist 2026 Forge setup, Rovo MCP, and judge testing guide"
```

---

### Task 8: Live Cloud Deployment, Judge Installation Link & Demo Video (Interactive Execution Phase)

- [ ] **Step 1:** Deploy updated `backend/` (from `codegeist-2026`) to Render free tier and verify `GET https://<render-host>/api/health` returns `version: "2.8.0"`.
- [ ] **Step 2:** Create free Atlassian Cloud Developer site (`go.atlassian.com/cloud-dev`), authenticate `forge login`, run `forge register` inside `forge-app/`, set `FORGE_APP_ID` on Render, update `remotes[0].baseUrl` in `forge-app/manifest.yml` if needed, run `forge deploy -e production` and `forge install`.
- [ ] **Step 3:** Smoke-test live inside Jira & Confluence & Rovo Studio:
  - Open Jira Project Page -> click **Use Demo Repo** -> verify Graph, Hotspots, Security findings load.
  - Open a Jira Issue mentioning a repo file -> verify 3-Hop Blast Radius + Create Sub-task + Post Brief Comment.
  - Open Rovo Chat / `rovo:mcp` -> invoke `calculate-blast-radius` & `scan-repo-security`.
  - Insert the Confluence Macro on a test page -> verify live snapshot renders.
- [ ] **Step 4:** Enable **Sharing** in Atlassian Developer Console -> copy installation link.
- [ ] **Step 5:** Record `< 5 min` demo video showing install/config, Jira Issue Panel, Jira Project Page, Rovo Agent / `rovo:mcp` + `SKILL.md`, and Confluence Macro; upload publicly to YouTube and submit on `https://codegeist2026.devpost.com/` before **December 22, 2026 at 8:00 PM UTC**.
