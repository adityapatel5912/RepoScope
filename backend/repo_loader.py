"""
repo_loader.py
Shallow-clones a GitHub repo into a temp directory, reads the README,
counts files, and persists state for the rest of the session.
"""
import hashlib
import logging
import os
import re

from key_rotator import next_guarded_github_token
import shutil
import stat
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlparse

from repo_tracker import load_state, save_state
from parse_cache import SKIP_DIRS

log = logging.getLogger("reposcope.repo_loader")


def clear_graph_cache() -> None:
    """
    Forget the cached graph.

    Imported lazily to avoid a circular import: orchestrator imports
    repo_loader, and repo_loader would otherwise import orchestrator.
    """
    try:
        from orchestrator import clear_graph_cache as _clear

        _clear()
    except Exception:  # noqa: BLE001 - the cache is an optimisation
        pass

# Use system temp dir for Windows compatibility
REPO_CACHE = Path(tempfile.gettempdir()) / "reposcope"

_ALLOWED_PUBLIC_GIT_HOSTS = {"github.com", "bitbucket.org"}
_VALID_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")


def validate_public_git_url(url: str) -> str:
    """Validate and normalize a public GitHub or Bitbucket repository URL."""
    if not isinstance(url, str):
        raise ValueError("Repository URL must be a string")
    raw = url.strip()
    if not raw or "?" in raw or "#" in raw:
        raise ValueError("Invalid repository URL")

    if "://" not in raw:
        lowered = raw.lower()
        if not lowered.startswith(("github.com/", "bitbucket.org/")):
            raise ValueError("Repository URL must use https://github.com or https://bitbucket.org")
        raw = f"https://{raw}"

    parsed = urlparse(raw)
    if parsed.scheme.lower() != "https":
        raise ValueError("Only HTTPS repository URLs are allowed")
    if parsed.username is not None or parsed.password is not None or "@" in parsed.netloc:
        raise ValueError("Credentials are not allowed in repository URL")
    if parsed.params or parsed.query or parsed.fragment:
        raise ValueError("Query strings, params, and fragments are not allowed in repository URL")

    host = parsed.netloc.lower()
    if host not in _ALLOWED_PUBLIC_GIT_HOSTS:
        raise ValueError(f"Unsupported repository host: {host!r}")

    path = parsed.path.rstrip("/")
    if path.endswith(".git"):
        path = path[:-4].rstrip("/")

    segments = [seg for seg in path.split("/") if seg]
    if len(segments) != 2:
        raise ValueError("Repository URL must point to an owner/repo path")

    for seg in segments:
        if seg in {".", ".."} or not _VALID_SEGMENT_RE.fullmatch(seg):
            raise ValueError(f"Invalid repository path segment: {seg!r}")

    owner, repo = segments
    return f"https://{host}/{owner}/{repo}"


def _force_remove(path: Path) -> bool:
    """
    Recursive delete that survives Windows quirks:
    - git object files are read-only → chmod +w before unlinking
    - returns True only if the path is really gone
    """
    if not path.exists():
        return True

    def _onerror(func, target, exc_info):
        try:
            os.chmod(target, stat.S_IWRITE)
            func(target)
        except Exception:
            pass

    try:
        shutil.rmtree(path, onerror=_onerror)
    except Exception as exc:
        log.warning("rmtree failed for %s: %s", path, exc)
    return not path.exists()


def git_clone_with_tls_fallback(
    clone_url: str,
    dest: Path,
    depth: int = 50,
    runner=None,
    filter_blobs: bool = False,
) -> subprocess.CompletedProcess:
    """Shallow-clone `clone_url` into `dest`, retrying with OpenSSL CA bundle on Windows Schannel root errors."""
    run_fn = runner or subprocess.run

    def _run_once(use_openssl: bool, use_filter: bool) -> subprocess.CompletedProcess:
        cmd = ["git"]
        if use_openssl:
            cmd.extend(["-c", "http.sslBackend=openssl"])
        cmd.extend(["clone", f"--depth={depth}"])
        if use_filter:
            cmd.append("--filter=blob:limit=1m")
        cmd.extend([clone_url, str(dest)])
        return run_fn(cmd, capture_output=True, text=True)

    result = _run_once(use_openssl=False, use_filter=filter_blobs)
    stderr = result.stderr or ""
    if result.returncode != 0 and filter_blobs and ("filter" in stderr.lower() or "does not support" in stderr.lower()):
        _force_remove(dest)
        result = _run_once(use_openssl=False, use_filter=False)
        stderr = result.stderr or ""
    if result.returncode != 0 and ("SEC_E_UNTRUSTED_ROOT" in stderr or "schannel:" in stderr):
        _force_remove(dest)
        result = _run_once(use_openssl=True, use_filter=filter_blobs)
        stderr = result.stderr or ""
        if result.returncode != 0 and filter_blobs and ("filter" in stderr.lower() or "does not support" in stderr.lower()):
            _force_remove(dest)
            result = _run_once(use_openssl=True, use_filter=False)
    return result


def load_repo(url: str, user_token: str | None = None) -> dict:
    """Clone the repo, read README, count files, persist state."""
    # Validate and normalize public GitHub / Bitbucket HTTPS URL
    url = validate_public_git_url(url)

    REPO_CACHE.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha1(url.encode()).hexdigest()[:12]
    dest = REPO_CACHE / h

    # Remove any previous clone at this path. If the directory is locked
    # (open handles, antivirus scan), fall back to a fresh unique dir so
    # a stale clone never blocks loading.
    if not _force_remove(dest):
        log.warning("Old clone at %s is locked — using a fresh directory", dest)
        i = 2
        while dest.exists() and i < 50:
            dest = REPO_CACHE / f"{h}-{i}"
            i += 1

    # Inject PAT for private repos — never log the token
    clone_url = url
    token = next_guarded_github_token(user_token)
    if token and urlparse(url).hostname == "github.com":
        clone_url = url.replace("https://", f"https://{token}@", 1)

    log.info("Cloning %s into %s", url, dest)
    result = git_clone_with_tls_fallback(clone_url, dest, depth=50)
    if result.returncode != 0:
        # Strip any token from error message before raising
        safe_err = result.stderr.replace(token or "", "***") if token else result.stderr
        raise RuntimeError(f"git clone failed: {safe_err}")

    # Read README
    readme = ""
    for name in ("README.md", "README.rst", "README.txt", "readme.md"):
        p = dest / name
        if p.exists():
            readme = p.read_text(errors="ignore")
            log.info("README found: %s (%d chars)", name, len(readme))
            break

    # Count files (skip .git)
    file_count = sum(
        1 for f in dest.rglob("*")
        if f.is_file() and ".git" not in f.parts
    )

    # Best-effort MCP index
    try:
        subprocess.run(
            [os.getenv("CODEBASE_MEMORY_PATH", "codebase-memory-mcp"), "index", str(dest)],
            capture_output=True,
            timeout=60,
        )
    except Exception:
        pass

    owner, name = _parse_github_url(url)

    # Persist state
    s = load_state()
    s["repo"] = f"{owner}/{name}"
    s["local_path"] = str(dest)
    s["readme"] = readme
    s["file_count"] = file_count
    # A repository cloned from GitHub is NOT local mode. The flag has to be
    # cleared explicitly: the state file persists between loads, so
    # without this a local repository loaded earlier would leave the UI
    # showing the LOCAL MODE badge over a GitHub clone — and the
    # live-update stream would stay open over a snapshot that never
    # changes.
    s["is_local"] = False
    save_state(s)

    # The active repository changed — the cached graph now describes a
    # different codebase.
    clear_graph_cache()
    _detach_stale_session(str(dest))

    log.info("Repo loaded: %s/%s  files=%d", owner, name, file_count)
    return {
        "local_path": str(dest),
        "owner": owner,
        "repo": name,
        "file_count": file_count,
        "readme_length": len(readme),
    }


def _parse_github_url(url: str) -> tuple[str, str]:
    parts = url.rstrip("/").replace(".git", "").split("/")
    return parts[-2], parts[-1]


def load_local_repo(path: str) -> dict:
    """
    Load a repository that is already on disk — no clone, no GitHub, no PAT.

    This is what makes local mode possible (Milestone 2.2, the `reposcope`
    CLI) and what makes the browser-QA harness hermetic: a QA run must not
    depend on the network, because a network failure looks like a product
    failure.

    Every downstream feature (graph, chat, impact analysis, onboarding, the
    PR bot) already reads `state["local_path"]`, so all of them light up
    without further change.

    Returns the same shape as `load_repo`.
    """
    root = Path(path).expanduser().resolve()
    if not root.is_dir():
        raise RuntimeError(f"Not a directory: {root}")

    readme = ""
    for name in ("README.md", "README.rst", "README.txt", "readme.md"):
        candidate = root / name
        if candidate.exists():
            readme = candidate.read_text(errors="ignore")
            log.info("README found: %s (%d chars)", name, len(readme))
            break

    file_count = sum(
        1
        for f in root.rglob("*")
        if f.is_file() and not (SKIP_DIRS & set(f.relative_to(root).parts))
    )

    name = root.name or "local"
    state = load_state()
    state["repo"] = name
    state["owner"] = ""
    state["local_path"] = str(root)
    state["readme"] = readme
    state["file_count"] = file_count
    state["is_local"] = True
    save_state(state)

    # The active repository changed — the cached graph now describes a
    # different codebase.
    clear_graph_cache()
    _detach_stale_session(str(root))

    log.info("Local repo loaded: %s  files=%d", root, file_count)
    return {
        "local_path": str(root),
        "owner": "",
        "repo": name,
        "file_count": file_count,
        "readme_length": len(readme),
        "is_local": True,
    }


def _detach_stale_session(root: str) -> None:
    """
    Release a live session that points at a DIFFERENT repository.

    The live session owns the graph the app serves. If a second
    repository is loaded while a session is attached to the first, the
    app would keep serving the FIRST repository's graph — the same class
    of bug as the stale graph cache, but with the live index on top of
    it.
    """
    try:
        from watcher import session

        if session.root and session.root != root:
            session.detach()
    except Exception:  # noqa: BLE001 - the watcher is an optimisation
        pass
