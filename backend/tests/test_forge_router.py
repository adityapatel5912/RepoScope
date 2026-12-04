"""Tests for the Atlassian Forge Remote API router (`/api/forge/*`)."""
import json

import pytest
from fastapi.testclient import TestClient

from forge_repo_pool import PooledRepo, forge_pool
from graph_builder import build_graph_from_repo
import main


def _sample_repo(tmp_path) -> PooledRepo:
    (tmp_path / "auth.py").write_text(
        "def verify_token(tok):\n"
        "    return tok == 'ok'\n",
        encoding="utf-8",
    )
    (tmp_path / "routes.py").write_text(
        "from auth import verify_token\n\n"
        "def login():\n"
        "    return verify_token('x')\n",
        encoding="utf-8",
    )
    (tmp_path / "test_auth.py").write_text(
        "from auth import verify_token\n\n"
        "def test_ok():\n"
        "    assert verify_token('ok')\n",
        encoding="utf-8",
    )
    graph = build_graph_from_repo(str(tmp_path))
    return PooledRepo(
        repo_url="https://github.com/org/sample",
        local_path=str(tmp_path),
        graph=graph,
        loaded_at=1.0,
    )


def _vuln_repo(tmp_path) -> PooledRepo:
    (tmp_path / "auth.py").write_text(
        "import os\n"
        "DEBUG = True\n\n"
        "def verify_token(tok):\n"
        "    return tok == 'ok'\n",
        encoding="utf-8",
    )
    (tmp_path / "db.py").write_text(
        "import sqlite3\n"
        "from auth import verify_token\n\n"
        "def run_query(cursor, user_id):\n"
        "    if verify_token('ok'):\n"
        "        cursor.execute(f'SELECT * FROM users WHERE id = {user_id}')\n",
        encoding="utf-8",
    )
    (tmp_path / "handler.py").write_text(
        "from flask import request\n\n"
        "def handle():\n"
        "    name = request.args.get('name')\n"
        "    eval(name)\n",
        encoding="utf-8",
    )
    graph = build_graph_from_repo(str(tmp_path))
    return PooledRepo(
        repo_url="https://github.com/org/vuln-sample",
        local_path=str(tmp_path),
        graph=graph,
        loaded_at=1.0,
    )


@pytest.mark.parametrize(
    ("path", "payload"),
    [
        ("/api/forge/project/overview", {"repo_url": "https://github.com/org/sample"}),
        ("/api/forge/issue/impact", {"repo_url": "https://github.com/org/sample"}),
        ("/api/forge/graph", {"repo_url": "https://github.com/org/sample"}),
        ("/api/forge/jira/graph", {"repo_url": "https://github.com/org/sample", "project_key": "PROJ", "issues": []}),
        ("/api/forge/security", {"repo_url": "https://github.com/org/sample"}),
        ("/api/forge/mcp/get-architecture-overview", {"repo_url": "https://github.com/org/sample"}),
    ],
)
def test_forge_endpoints_require_auth_when_bypass_off(monkeypatch, path, payload):
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/test")
    client = TestClient(main.app)
    res = client.post(path, json=payload)
    assert res.status_code == 401


def test_forge_project_overview_returns_arch_hotspots_security_and_onboarding(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _vuln_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res = client.post(
        "/api/forge/project/overview",
        json={"repo_url": pooled.repo_url, "force_refresh": False},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["architecture"]["available"] is True
    assert body["architecture"]["node_count"] > 0
    assert "files" in body["hotspots"]
    assert body["security_summary"]["total"] >= 1
    assert "by_engine" in body["security_summary"]
    assert body["onboarding"]["ok"] is True
    assert len(body["onboarding"]["tiers"]) == 4


def test_forge_issue_impact_matches_mentioned_file_and_handles_zero_match(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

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
    assert isinstance(body["security_flags"], list)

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
    assert empty_body["blast_radius"] is None
    assert len(empty_body["candidate_files"]) >= 1


def test_forge_issue_impact_explicit_target_and_relevant_security_flags(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _vuln_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res = client.post(
        "/api/forge/issue/impact",
        json={
            "repo_url": pooled.repo_url,
            "issue_summary": "General cleanup",
            "target_file": "auth.py",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["matched_target"] == "file:auth.py"
    assert body["blast_radius"]["total_impacted"] >= 1
    flagged_files = {f["file"] for f in body["security_flags"]}
    assert "auth.py" in flagged_files or "db.py" in flagged_files


def test_forge_graph_returns_graph_and_mindmap_modes(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res_graph = client.post(
        "/api/forge/graph",
        json={"repo_url": pooled.repo_url, "mode": "graph"},
    )
    assert res_graph.status_code == 200
    graph_body = res_graph.json()
    assert len(graph_body["nodes"]) > 0
    assert len(graph_body["edges"]) > 0
    assert graph_body["graph_summary"]["node_count"] == len(graph_body["nodes"])

    res_mindmap = client.post(
        "/api/forge/graph",
        json={"repo_url": pooled.repo_url, "mode": "mindmap"},
    )
    assert res_mindmap.status_code == 200
    mm_body = res_mindmap.json()
    assert mm_body["root"]["kind"] == "root"
    assert len(mm_body["pillars"]) > 0


def test_forge_jira_graph_builds_issue_hierarchy_and_code_cross_links(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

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
                    "links": [
                        {"type": "blocks", "target_key": "PROJ-2"},
                        {"type": "relates_to", "target_key": "PROJ-3"},
                    ],
                },
                {
                    "key": "PROJ-2",
                    "summary": "Update login in routes.py",
                    "status": "To Do",
                    "issue_type": "Task",
                    "parent_key": "PROJ-1",
                    "links": [],
                },
                {
                    "key": "PROJ-3",
                    "summary": "Docs update",
                    "status": "Done",
                    "issue_type": "Task",
                    "parent_key": None,
                    "links": [],
                },
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    node_types = {n["type"] for n in body["nodes"]}
    edge_types = {e["type"] for e in body["edges"]}
    assert "jira_issue" in node_types
    assert "file" in node_types or "symbol" in node_types
    assert {"blocks", "parent_of", "relates_to", "touches"} <= edge_types
    assert body["summary"]["jira_issues"] == 3


def test_forge_security_scans_and_enriches_patch_previews(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _vuln_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res_with_taint = client.post(
        "/api/forge/security",
        json={"repo_url": pooled.repo_url, "include_taint": True},
    )
    assert res_with_taint.status_code == 200
    body = res_with_taint.json()
    assert body["total_flags"] >= 2
    assert any(f.get("type") == "TAINT" for f in body["flags"])
    assert any("patch_preview" in f and f["patch_preview"]["ok"] for f in body["flags"])

    res_no_taint = client.post(
        "/api/forge/security",
        json={"repo_url": pooled.repo_url, "include_taint": False},
    )
    assert res_no_taint.status_code == 200
    assert not any(f.get("type") == "TAINT" for f in res_no_taint.json()["flags"])


def test_forge_mcp_dispatch_executes_all_deterministic_tools_and_404_unknown(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _vuln_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)

    res_arch = client.post(
        "/api/forge/mcp/get-architecture-overview",
        json={"repo_url": pooled.repo_url},
    )
    assert res_arch.status_code == 200
    assert res_arch.json()["available"] is True

    res_blast = client.post(
        "/api/forge/mcp/calculate-blast-radius",
        json={"repo_url": pooled.repo_url, "target_file": "auth.py", "depth": 3},
    )
    assert res_blast.status_code == 200
    assert res_blast.json()["available"] is True

    res_skel = client.post(
        "/api/forge/mcp/get-ast-skeleton",
        json={"repo_url": pooled.repo_url, "file_path": "auth.py"},
    )
    assert res_skel.status_code == 200
    assert res_skel.json()["available"] is True

    res_hotspots = client.post(
        "/api/forge/mcp/get-hotspots",
        json={"repo_url": pooled.repo_url, "limit": 5},
    )
    assert res_hotspots.status_code == 200
    assert res_hotspots.json()["available"] is True

    res_diff = client.post(
        "/api/forge/mcp/diff-interface-contracts",
        json={
            "repo_url": pooled.repo_url,
            "file_path": "auth.py",
            "old_source": "def verify_token(tok):\n    return True\n",
            "new_source": "def verify_token(tok, strict):\n    return True\n",
        },
    )
    assert res_diff.status_code == 200
    diff_body = res_diff.json()
    assert diff_body["available"] is True
    assert diff_body["file"] == "auth.py"
    assert diff_body["consumers_attached"] is True
    assert "counts" in diff_body

    res_sec = client.post(
        "/api/forge/mcp/scan-repo-security",
        json={"repo_url": pooled.repo_url},
    )
    assert res_sec.status_code == 200
    assert res_sec.json()["available"] is True
    assert res_sec.json()["total_flags"] >= 1

    res_unknown = client.post(
        "/api/forge/mcp/non-existent-tool",
        json={"repo_url": pooled.repo_url},
    )
    assert res_unknown.status_code == 404


def test_forge_invalid_repo_url_returns_400(monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    client = TestClient(main.app)

    for path, extra in [
        ("/api/forge/project/overview", {}),
        ("/api/forge/issue/impact", {}),
        ("/api/forge/graph", {}),
        ("/api/forge/jira/graph", {"project_key": "PROJ", "issues": []}),
        ("/api/forge/security", {}),
        ("/api/forge/mcp/get-architecture-overview", {}),
    ]:
        res = client.post(path, json={"repo_url": "http://127.0.0.1:8000/bad", **extra})
        assert res.status_code == 400


def test_forge_security_redacts_secrets_in_patch_previews_and_skips_env(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")

    raw_or_key = "sk-or-v1-secret9876543210abcdef"
    raw_gh_pat = "ghp_0123456789abcdefghijklmnopqrstuvwxyz"
    raw_custom = "super_secret_raw_token_998877"
    raw_env_pw = "my_env_raw_secret_value_12345"

    (tmp_path / "secrets.py").write_text(
        f'API_KEY = "{raw_or_key}"\n'
        f'GH_TOKEN = "{raw_gh_pat}"\n'
        f'CUSTOM_TOKEN = "{raw_custom}"\n',
        encoding="utf-8",
    )
    (tmp_path / ".env").write_text(
        f"DB_PASSWORD={raw_env_pw}\n"
        f"OPENROUTER_KEY={raw_or_key}\n",
        encoding="utf-8",
    )
    graph = build_graph_from_repo(str(tmp_path))
    pooled = PooledRepo(
        repo_url="https://github.com/org/secrets-sample",
        local_path=str(tmp_path),
        graph=graph,
        loaded_at=1.0,
    )
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    for endpoint in ("/api/forge/security", "/api/forge/mcp/scan-repo-security"):
        res = client.post(endpoint, json={"repo_url": pooled.repo_url})
        assert res.status_code == 200
        body = res.json()
        serialized = json.dumps(body)

        for secret in (raw_or_key, raw_gh_pat, raw_custom, raw_env_pw):
            assert secret not in serialized

        env_flags = [f for f in body["flags"] if f.get("file", "").endswith(".env")]
        assert env_flags
        assert all("patch_preview" not in f for f in env_flags)

        py_secret_patches = [
            f["patch_preview"]
            for f in body["flags"]
            if f.get("file") == "secrets.py" and "patch_preview" in f
        ]
        assert py_secret_patches
        assert all("<redacted>" in p["diff"] for p in py_secret_patches)


def test_forge_jira_graph_handles_blocked_by_direction(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res = client.post(
        "/api/forge/jira/graph",
        json={
            "repo_url": pooled.repo_url,
            "project_key": "PROJ",
            "issues": [
                {
                    "key": "PROJ-1",
                    "summary": "Harden auth.py",
                    "status": "In Progress",
                    "issue_type": "Story",
                    "parent_key": None,
                    "links": [],
                },
                {
                    "key": "PROJ-2",
                    "summary": "Update routes.py",
                    "status": "To Do",
                    "issue_type": "Task",
                    "parent_key": None,
                    "links": [{"type": "blocked_by", "target_key": "PROJ-1"}],
                },
            ],
        },
    )
    assert res.status_code == 200
    assert {"source": "jira:PROJ-1", "target": "jira:PROJ-2", "type": "blocks"} in res.json()["edges"]


def test_forge_mcp_parse_int_handles_null_and_rejects_invalid_values(tmp_path, monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "development")
    pooled = _sample_repo(tmp_path)
    monkeypatch.setattr(forge_pool, "get_or_load", lambda url, force_refresh=False: pooled)

    client = TestClient(main.app)
    res_null = client.post(
        "/api/forge/mcp/calculate-blast-radius",
        json={"repo_url": pooled.repo_url, "target_file": "auth.py", "depth": None},
    )
    assert res_null.status_code == 200
    assert res_null.json()["available"] is True

    for bad_payload in [
        {"repo_url": pooled.repo_url, "target_file": "auth.py", "depth": "abc"},
        {"repo_url": pooled.repo_url, "target_file": "auth.py", "depth": True},
    ]:
        res_bad = client.post("/api/forge/mcp/calculate-blast-radius", json=bad_payload)
        assert res_bad.status_code == 400

    res_bad_limit = client.post(
        "/api/forge/mcp/get-hotspots",
        json={"repo_url": pooled.repo_url, "limit": "xyz"},
    )
    assert res_bad_limit.status_code == 400
