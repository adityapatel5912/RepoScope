"""Tests for backend/rate_limit.py owner-key quota protection."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from rate_limit import OwnerQuotaExceeded, OwnerQuotaLimiter, QuotaRule  # noqa: E402
import key_rotator  # noqa: E402


def _make_limiter(**overrides) -> OwnerQuotaLimiter:
    rule = QuotaRule(
        per_ip_per_min=overrides.get("per_ip_per_min", 2),
        per_ip_per_day=overrides.get("per_ip_per_day", 5),
        global_per_min=overrides.get("global_per_min", 4),
        global_per_day=overrides.get("global_per_day", 8),
        max_concurrent=overrides.get("max_concurrent", 2),
        backoff_seconds=overrides.get("backoff_seconds", 30),
    )
    return OwnerQuotaLimiter(rules={"llm": rule, "github": rule}, enforce_in_tests=True)


def test_per_ip_minute_and_window_reset():
    lim = _make_limiter(per_ip_per_min=2)
    lim.acquire("llm", client_id="1.2.3.4", now=100.0)
    lim.release("llm")
    lim.acquire("llm", client_id="1.2.3.4", now=105.0)
    lim.release("llm")

    with pytest.raises(OwnerQuotaExceeded) as exc:
        lim.acquire("llm", client_id="1.2.3.4", now=110.0)
    assert exc.value.bucket == "llm"
    assert exc.value.retry_after_seconds >= 1

    # Different visitor IP still has its own budget
    lim.acquire("llm", client_id="5.6.7.8", now=110.0)
    lim.release("llm")

    # Original IP recovers after 60s sliding window passes
    lim.acquire("llm", client_id="1.2.3.4", now=161.0)
    lim.release("llm")


def test_global_minute_and_concurrency_caps():
    lim = _make_limiter(per_ip_per_min=5, global_per_min=3, max_concurrent=2)
    lim.acquire("llm", client_id="ip-1", now=200.0)
    lim.acquire("llm", client_id="ip-2", now=201.0)

    # Third simultaneous request hits max_concurrent=2
    with pytest.raises(OwnerQuotaExceeded):
        lim.acquire("llm", client_id="ip-3", now=202.0)

    lim.release("llm")
    lim.acquire("llm", client_id="ip-3", now=203.0)
    lim.release("llm")
    lim.release("llm")

    # Fourth request within 60s across any IP hits global_per_min=3
    with pytest.raises(OwnerQuotaExceeded):
        lim.acquire("llm", client_id="ip-4", now=204.0)


def test_backoff_blocks_until_expiry():
    lim = _make_limiter(backoff_seconds=20)
    lim.trigger_backoff("llm", seconds=20, now=500.0)

    with pytest.raises(OwnerQuotaExceeded) as exc:
        lim.acquire("llm", client_id="ip-1", now=505.0)
    assert exc.value.retry_after_seconds >= 15

    # Passes once backoff window expires
    lim.acquire("llm", client_id="ip-1", now=521.0)
    lim.release("llm")


def test_byok_github_token_never_consumes_owner_quota(monkeypatch):
    strict = _make_limiter(per_ip_per_min=1, global_per_min=1)
    monkeypatch.setattr("rate_limit.OWNER_LIMITER", strict)
    monkeypatch.setattr(key_rotator.GITHUB_ROTATOR, "keys", ["ghp_owner_token"])

    # User BYOK PAT succeeds repeatedly even with 1/min owner cap
    assert key_rotator.next_guarded_github_token("ghp_user_byok") == "ghp_user_byok"
    assert key_rotator.next_guarded_github_token("ghp_user_byok") == "ghp_user_byok"

    # Server owner token consumes quota and then trips on second call
    assert key_rotator.next_guarded_github_token(None) == "ghp_owner_token"
    with pytest.raises(OwnerQuotaExceeded):
        key_rotator.next_guarded_github_token(None)
