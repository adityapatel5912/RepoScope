"""
test_agent_dispatcher.py
Unit and API integration tests for RepoScope's agentic chat tool dispatcher
and expanded chat_actions coverage (PR Bot, Security, Impact, Insights, Mind Map, Harness).
"""

import asyncio
import pytest
from fastapi.testclient import TestClient

from main import app
import main as main_mod
from agent_dispatcher import dispatch_agent_tools
from chat_actions import detect_chat_actions

pytestmark = pytest.mark.usefixtures("fake_ai_provider")


SAMPLE_GRAPH = {
    "nodes": [
        {"id": "file:backend/main.py", "label": "backend/main.py", "type": "file", "file": "backend/main.py"},
        {"id": "file:backend/auth.py", "label": "backend/auth.py", "type": "file", "file": "backend/auth.py"},
        {"id": "func:backend/auth.py::verify_token", "label": "verify_token", "type": "function", "file": "backend/auth.py"},
    ],
    "edges": [
        {"source": "file:backend/main.py", "target": "file:backend/auth.py", "type": "imports"},
    ],
}


def test_detect_chat_actions_covers_all_features():
    pr_acts = detect_chat_actions("Ask PR bot to review backend/auth.py", graph=SAMPLE_GRAPH)
    assert any(a["kind"] == "pr_impact" for a in pr_acts)

    view_acts = detect_chat_actions("Open the six-pillar mind map view", graph=SAMPLE_GRAPH)
    assert any(a["kind"] == "view_mode" and a["view"] == "mindmap" for a in view_acts)

    harness_acts = detect_chat_actions("Help me connect Claude Code via MCP harness", graph=SAMPLE_GRAPH)
    assert any(a["kind"] == "harness" for a in harness_acts)

    insights_acts = detect_chat_actions("Show dependency cycles and central hubs", graph=SAMPLE_GRAPH)
    assert any(a["kind"] == "insights" for a in insights_acts)

    tm_acts = detect_chat_actions("Open time machine to compare architectural drift", graph=SAMPLE_GRAPH)
    assert any(a["kind"] == "metrics" and a["view"] == "timemachine" for a in tm_acts)


def test_dispatch_agent_tools_executes_pr_bot_and_impact():
    res = asyncio.run(
        dispatch_agent_tools(
            "Ask PR bot about changes to backend/auth.py and what breaks if I change backend/auth.py",
            graph=SAMPLE_GRAPH,
            repo_root=None,
            mode="understanding",
            repo="adityapatel5912/RepoScope",
        )
    )
    tool_ids = {t["tool"] for t in res["executed_tools"]}
    assert "pr_bot" in tool_ids
    assert "impact_analyzer" in tool_ids
    assert "[TOOL: PR Bot]" in res["tool_context"]
    assert "[TOOL: 3-Hop Blast Radius" in res["tool_context"]


def test_api_chat_agent_prepare_endpoint(monkeypatch):
    monkeypatch.setattr(main_mod, "load_state", lambda: {"repo": "adityapatel5912/RepoScope", "local_path": None})
    client = TestClient(app)
    res = client.post(
        "/api/chat/agent-prepare",
        json={"mode": "understanding", "message": "Switch to mind map and open MCP harness", "repo": "adityapatel5912/RepoScope"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    kinds = {a["kind"] for a in body["actions"]}
    assert "view_mode" in kinds
    assert "harness" in kinds
