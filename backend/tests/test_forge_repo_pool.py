import subprocess
import threading
import time
from pathlib import Path

import pytest

import forge_repo_pool as pool_mod


def test_repo_pool_isolates_multiple_repos_and_caches(tmp_path, monkeypatch):
    calls = []

    def fake_clone(url: str, dest: Path):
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
    def fake_clone(url: str, dest: Path):
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "mod.py").write_text("def x(): pass\n", encoding="utf-8")

    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    monkeypatch.setattr(pool_mod, "_clone_shallow", fake_clone)

    pool = pool_mod.RepoPool(max_entries=2, ttl_seconds=600)
    r_one = pool.get_or_load("https://github.com/org/one")
    pool.get_or_load("https://github.com/org/two")
    # Touch 'one' so 'two' becomes least-recently-used before adding 'three'
    assert pool.get_or_load("https://github.com/org/one") is r_one
    pool.get_or_load("https://github.com/org/three")
    assert len(pool._entries) == 2
    assert "https://github.com/org/one" in pool._entries
    assert "https://github.com/org/three" in pool._entries
    assert "https://github.com/org/two" not in pool._entries

    errors = []

    def worker(idx: int):
        try:
            pool.get_or_load(f"https://github.com/org/repo-{idx % 2}")
        except Exception as exc:  # pragma: no cover - surfaced by assert
            errors.append(exc)

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert errors == []


def test_repo_pool_ttl_expiration_and_force_refresh(tmp_path, monkeypatch):
    calls = []
    clock = [100.0]

    def fake_clone(url: str, dest: Path):
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "svc.py").write_text("def svc():\n    return 2\n", encoding="utf-8")
        calls.append(url)

    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    monkeypatch.setattr(pool_mod, "_clone_shallow", fake_clone)
    monkeypatch.setattr(pool_mod.time, "monotonic", lambda: clock[0])

    pool = pool_mod.RepoPool(max_entries=4, ttl_seconds=60)
    first = pool.get_or_load("https://github.com/org/svc")
    assert len(calls) == 1

    # Still fresh at +30s
    clock[0] = 130.0
    second = pool.get_or_load("https://github.com/org/svc")
    assert second is first
    assert len(calls) == 1

    # force_refresh reloads even while within TTL
    forced = pool.get_or_load("https://github.com/org/svc", force_refresh=True)
    assert forced is not first
    assert len(calls) == 2

    # Advance past TTL -> reloads again
    clock[0] = 200.0
    expired = pool.get_or_load("https://github.com/org/svc")
    assert expired is not forced
    assert len(calls) == 3


def test_repo_pool_rejects_invalid_urls(tmp_path, monkeypatch):
    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    pool = pool_mod.RepoPool()

    for bad_url in [
        "",
        "http://github.com/org/repo",
        "https://gitlab.com/org/repo",
        "https://user:pass@github.com/org/repo",
        "https://github.com/org/repo?foo=bar",
        "https://github.com/onlyone",
        "file:///etc/passwd",
    ]:
        with pytest.raises(ValueError):
            pool.get_or_load(bad_url)


def test_repo_pool_coalesces_same_url_and_does_not_block_different_urls(tmp_path, monkeypatch):
    clone_counts = {}
    count_lock = threading.Lock()
    both_started = threading.Barrier(2, timeout=2.0)

    def fake_clone(url: str, dest: Path):
        with count_lock:
            clone_counts[url] = clone_counts.get(url, 0) + 1
        if url.endswith("/a") or url.endswith("/b"):
            # Proves /a and /b run concurrently rather than serializing on a single global lock
            both_started.wait()
        else:
            time.sleep(0.05)
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "m.py").write_text("def m():\n    return 1\n", encoding="utf-8")

    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    monkeypatch.setattr(pool_mod, "_clone_shallow", fake_clone)

    pool = pool_mod.RepoPool(max_entries=8, ttl_seconds=600)

    # Different URLs run in parallel without deadlocking the barrier
    t_a = threading.Thread(target=pool.get_or_load, args=("https://github.com/org/a",))
    t_b = threading.Thread(target=pool.get_or_load, args=("https://github.com/org/b",))
    t_a.start()
    t_b.start()
    t_a.join(timeout=3.0)
    t_b.join(timeout=3.0)
    assert not t_a.is_alive() and not t_b.is_alive()

    # Same URL coalesces so clone only runs once
    same_threads = [
        threading.Thread(target=pool.get_or_load, args=("https://github.com/org/coalesce",))
        for _ in range(4)
    ]
    for t in same_threads:
        t.start()
    for t in same_threads:
        t.join(timeout=3.0)
    assert clone_counts["https://github.com/org/coalesce"] == 1


def test_clone_shallow_github_token_and_redaction_and_bitbucket(tmp_path, monkeypatch):
    recorded_cmds = []
    token_calls = []

    def fake_token():
        token_calls.append("called")
        return "ghp_secret_12345"

    def fake_run(cmd, capture_output=True, text=True):
        recorded_cmds.append(cmd)
        if "bitbucket.org" in cmd[3]:
            return subprocess.CompletedProcess(cmd, 0, "", "")
        return subprocess.CompletedProcess(
            cmd,
            128,
            "",
            "fatal: Authentication failed for 'https://ghp_secret_12345@github.com/org/priv'",
        )

    monkeypatch.setattr(pool_mod, "next_guarded_github_token", fake_token)
    monkeypatch.setattr(pool_mod.subprocess, "run", fake_run)

    # Bitbucket must NOT request a GitHub token
    bb_dest = tmp_path / "bb"
    pool_mod._clone_shallow("https://bitbucket.org/team/repo", bb_dest)
    assert token_calls == []
    assert recorded_cmds[-1][:3] == ["git", "clone", "--depth=20"]
    assert recorded_cmds[-1][3] == "https://bitbucket.org/team/repo"

    # GitHub requests a token and redacts it from error output
    gh_dest = tmp_path / "gh"
    with pytest.raises(RuntimeError) as exc_info:
        pool_mod._clone_shallow("https://github.com/org/priv", gh_dest)
    assert len(token_calls) == 1
    assert "ghp_secret_12345" not in str(exc_info.value)
    assert "***" in str(exc_info.value)


def test_repo_pool_clear_and_no_global_state_mutation(tmp_path, monkeypatch):
    import orchestrator
    import repo_tracker

    def fake_clone(url: str, dest: Path):
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "main.py").write_text("def hello():\n    return 'hi'\n", encoding="utf-8")

    monkeypatch.setattr(pool_mod, "REPO_CACHE", tmp_path)
    monkeypatch.setattr(pool_mod, "_clone_shallow", fake_clone)

    state_before = repo_tracker.load_state()
    graph_cache_before = dict(orchestrator._graph_cache)

    pool = pool_mod.RepoPool(max_entries=4, ttl_seconds=600)
    loaded = pool.get_or_load("https://github.com/org/clean")
    assert Path(loaded.local_path).exists()

    assert repo_tracker.load_state() == state_before
    assert orchestrator._graph_cache == graph_cache_before

    pool.clear()
    assert len(pool._entries) == 0
    assert not Path(loaded.local_path).exists()


def test_clone_shallow_retries_with_openssl_on_schannel_error(tmp_path, monkeypatch):
    recorded_cmds = []

    def fake_run(cmd, capture_output=True, text=True):
        recorded_cmds.append(cmd)
        if len(recorded_cmds) == 1:
            return subprocess.CompletedProcess(
                cmd,
                128,
                "",
                "fatal: unable to access 'https://github.com/org/repo/': schannel: SEC_E_UNTRUSTED_ROOT (0x80090325)",
            )
        return subprocess.CompletedProcess(cmd, 0, "", "")

    monkeypatch.setattr(pool_mod, "next_guarded_github_token", lambda: None)
    monkeypatch.setattr(pool_mod.subprocess, "run", fake_run)

    dest = tmp_path / "schannel_retry"
    pool_mod._clone_shallow("https://github.com/org/repo", dest)
    assert len(recorded_cmds) == 2
    assert recorded_cmds[0][:3] == ["git", "clone", "--depth=20"]
    assert recorded_cmds[1][:5] == ["git", "-c", "http.sslBackend=openssl", "clone", "--depth=20"]
