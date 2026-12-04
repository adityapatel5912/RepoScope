"""
forge_repo_pool.py
Thread-safe multi-tenant LRU graph pool for Forge remote API requests.
Clones public GitHub/Bitbucket repositories into isolated directories under
`REPO_CACHE / "forge"` without mutating global `repo_tracker` or
`orchestrator._graph_cache` state.
"""
import hashlib
import logging
import subprocess
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

from graph_builder import build_graph_from_repo
from key_rotator import next_guarded_github_token
from repo_loader import (
    REPO_CACHE,
    _force_remove,
    git_clone_with_tls_fallback,
    validate_public_git_url,
)

log = logging.getLogger("reposcope.forge_repo_pool")


@dataclass
class PooledRepo:
    repo_url: str
    local_path: str
    graph: dict
    loaded_at: float


def _clone_shallow(url: str, dest: Path) -> None:
    """Shallow-clone a validated git URL with depth=20, redacting any token."""
    clone_url = url
    token: str | None = None
    is_github = urlparse(url).hostname == "github.com"
    if is_github:
        token = next_guarded_github_token()
        if token:
            clone_url = url.replace("https://", f"https://{token}@", 1)

    dest.parent.mkdir(parents=True, exist_ok=True)
    result = git_clone_with_tls_fallback(
        clone_url,
        dest,
        depth=20,
        runner=subprocess.run,
        filter_blobs=is_github,
    )
    if result.returncode != 0:
        safe_err = result.stderr.replace(token, "***") if token else result.stderr
        raise RuntimeError(f"git clone failed: {safe_err}")


class RepoPool:
    """Thread-safe LRU + TTL pool of shallow-cloned repositories and code graphs."""

    def __init__(self, max_entries: int = 8, ttl_seconds: int = 1800) -> None:
        if max_entries < 1:
            raise ValueError("max_entries must be >= 1")
        if ttl_seconds < 0:
            raise ValueError("ttl_seconds must be >= 0")
        self.max_entries = max_entries
        self.ttl_seconds = ttl_seconds
        self._entries: OrderedDict[str, PooledRepo] = OrderedDict()
        self._pool_lock = threading.Lock()
        self._url_locks: dict[str, threading.Lock] = {}

    def get_or_load(self, repo_url: str, force_refresh: bool = False) -> PooledRepo:
        """Return a cached PooledRepo or clone/parse it under a per-URL lock."""
        normalized = validate_public_git_url(repo_url)
        with self._pool_lock:
            url_lock = self._url_locks.setdefault(normalized, threading.Lock())

        with url_lock:
            now = time.monotonic()
            stale_entry: PooledRepo | None = None
            with self._pool_lock:
                existing = self._entries.get(normalized)
                if existing is not None and not force_refresh:
                    if (now - existing.loaded_at) < self.ttl_seconds:
                        self._entries.move_to_end(normalized)
                        return existing
                    stale_entry = self._entries.pop(normalized, None)
                elif existing is not None and force_refresh:
                    stale_entry = self._entries.pop(normalized, None)

            repo_hash = hashlib.sha1(normalized.encode("utf-8")).hexdigest()[:12]
            base_dir = REPO_CACHE / "forge"
            base_dir.mkdir(parents=True, exist_ok=True)
            dest = base_dir / repo_hash

            if stale_entry is not None and Path(stale_entry.local_path) != dest:
                _force_remove(Path(stale_entry.local_path))

            if dest.exists() and not _force_remove(dest):
                log.warning("Old forge clone at %s is locked — using a fresh directory", dest)
                i = 2
                while dest.exists() and i < 50:
                    dest = base_dir / f"{repo_hash}-{i}"
                    i += 1

            try:
                _clone_shallow(normalized, dest)
                graph = build_graph_from_repo(str(dest))
            except Exception:
                if dest.exists():
                    _force_remove(dest)
                raise

            entry = PooledRepo(
                repo_url=normalized,
                local_path=str(dest),
                graph=graph,
                loaded_at=time.monotonic(),
            )

            evicted: list[PooledRepo] = []
            with self._pool_lock:
                self._entries[normalized] = entry
                self._entries.move_to_end(normalized)
                while len(self._entries) > self.max_entries:
                    _, old_entry = self._entries.popitem(last=False)
                    if old_entry.repo_url != normalized:
                        evicted.append(old_entry)

            for old_entry in evicted:
                _force_remove(Path(old_entry.local_path))

            return entry

    def clear(self) -> None:
        """Clear all cached entries and remove their cloned directories."""
        with self._pool_lock:
            entries = list(self._entries.values())
            self._entries.clear()
        for entry in entries:
            _force_remove(Path(entry.local_path))


forge_pool = RepoPool()
