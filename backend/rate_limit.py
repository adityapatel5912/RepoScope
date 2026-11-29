"""
rate_limit.py
Per-visitor and global rate limiter protecting owner-configured server API keys
(Groq, OpenRouter, NVIDIA NIM, GitHub PATs) on public hosted deployments.

User-supplied BYOK keys (session AI headers or BYOK GitHub PATs) and Chrome
on-device Gemini Nano never consume server owner quotas.
"""
from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from contextvars import ContextVar
from dataclasses import dataclass
from threading import Lock
from typing import Deque

# Client IP bound per HTTP request by FastAPI middleware in backend/main.py
client_ip_var: ContextVar[str] = ContextVar("reposcope_client_ip", default="local")


class OwnerQuotaExceeded(RuntimeError):
    """Raised when a visitor or global server-key quota limit is exceeded."""

    def __init__(self, message: str, bucket: str, retry_after_seconds: int = 15):
        super().__init__(message)
        self.bucket = bucket
        self.retry_after_seconds = max(1, int(retry_after_seconds))


@dataclass(frozen=True)
class QuotaRule:
    per_ip_per_min: int
    per_ip_per_day: int
    global_per_min: int
    global_per_day: int
    max_concurrent: int = 0
    backoff_seconds: int = 45


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if raw:
        try:
            val = int(raw)
            if val >= 0:
                return val
        except ValueError:
            pass
    return default


def _default_rules() -> dict[str, QuotaRule]:
    return {
        "llm": QuotaRule(
            per_ip_per_min=_env_int("OWNER_LLM_RPM_PER_IP", 6),
            per_ip_per_day=_env_int("OWNER_LLM_RPD_PER_IP", 60),
            global_per_min=_env_int("OWNER_LLM_RPM_GLOBAL", 24),
            global_per_day=_env_int("OWNER_LLM_RPD_GLOBAL", 300),
            max_concurrent=_env_int("OWNER_LLM_MAX_CONCURRENT", 4),
            backoff_seconds=_env_int("OWNER_BACKOFF_SECONDS", 45),
        ),
        "tts": QuotaRule(
            per_ip_per_min=_env_int("OWNER_TTS_RPM_PER_IP", 4),
            per_ip_per_day=_env_int("OWNER_TTS_RPD_PER_IP", 30),
            global_per_min=_env_int("OWNER_TTS_RPM_GLOBAL", 12),
            global_per_day=_env_int("OWNER_TTS_RPD_GLOBAL", 150),
            max_concurrent=_env_int("OWNER_TTS_MAX_CONCURRENT", 2),
            backoff_seconds=_env_int("OWNER_BACKOFF_SECONDS", 45),
        ),
        "github": QuotaRule(
            per_ip_per_min=_env_int("OWNER_GH_RPM_PER_IP", 15),
            per_ip_per_day=_env_int("OWNER_GH_RPD_PER_IP", 120),
            global_per_min=_env_int("OWNER_GH_RPM_GLOBAL", 45),
            global_per_day=_env_int("OWNER_GH_RPD_GLOBAL", 500),
            max_concurrent=0,
            backoff_seconds=_env_int("OWNER_BACKOFF_SECONDS", 45),
        ),
    }


def _prune(dq: Deque[float], now: float, window_s: float) -> None:
    cutoff = now - window_s
    while dq and dq[0] <= cutoff:
        dq.popleft()


class OwnerQuotaLimiter:
    """Thread-safe sliding-window & concurrency limiter for owner API keys."""

    def __init__(
        self,
        rules: dict[str, QuotaRule] | None = None,
        enforce_in_tests: bool = False,
    ):
        self._rules = rules or _default_rules()
        self._enforce_in_tests = enforce_in_tests
        self._lock = Lock()
        self._ip_minute: dict[tuple[str, str], Deque[float]] = defaultdict(deque)
        self._ip_day: dict[tuple[str, str], Deque[float]] = defaultdict(deque)
        self._global_minute: dict[str, Deque[float]] = defaultdict(deque)
        self._global_day: dict[str, Deque[float]] = defaultdict(deque)
        self._in_flight: dict[str, int] = defaultdict(int)
        self._blocked_until: dict[str, float] = {}

    def is_active(self) -> bool:
        if os.getenv("OWNER_RATE_LIMIT_ENABLED", "1") == "0":
            return False
        if not self._enforce_in_tests:
            if os.getenv("REPOSCOPE_QA") == "1" or "PYTEST_CURRENT_TEST" in os.environ:
                return False
        return True

    def acquire(
        self,
        bucket: str,
        client_id: str | None = None,
        now: float | None = None,
    ) -> None:
        """Reserve a request slot for an owner API key, or raise OwnerQuotaExceeded."""
        if not self.is_active():
            return
        rule = self._rules.get(bucket)
        if rule is None:
            return
        ts = time.monotonic() if now is None else now
        cid = (client_id or client_ip_var.get() or "local").strip() or "local"

        with self._lock:
            blocked_until = self._blocked_until.get(bucket, 0.0)
            if blocked_until > ts:
                wait_s = max(1, int(blocked_until - ts) + 1)
                raise OwnerQuotaExceeded(
                    f"Shared {bucket} key backoff active ({wait_s}s left). Switch to Chrome Gemini Nano (unlimited, 0 B uploaded) or enter your own BYOK key.",
                    bucket=bucket,
                    retry_after_seconds=wait_s,
                )

            if rule.max_concurrent > 0 and self._in_flight[bucket] >= rule.max_concurrent:
                raise OwnerQuotaExceeded(
                    f"Shared {bucket} key is busy ({rule.max_concurrent} concurrent limit). Wait a moment or add your own BYOK key.",
                    bucket=bucket,
                    retry_after_seconds=5,
                )

            ip_key = (bucket, cid)
            _prune(self._ip_minute[ip_key], ts, 60.0)
            _prune(self._ip_day[ip_key], ts, 86_400.0)
            _prune(self._global_minute[bucket], ts, 60.0)
            _prune(self._global_day[bucket], ts, 86_400.0)

            if len(self._ip_minute[ip_key]) >= rule.per_ip_per_min:
                retry_s = max(1, int(60.0 - (ts - self._ip_minute[ip_key][0])) + 1)
                raise OwnerQuotaExceeded(
                    f"Rate limit exceeded for shared {bucket} key ({rule.per_ip_per_min}/min). Use Chrome Gemini Nano (unlimited) or your own BYOK key.",
                    bucket=bucket,
                    retry_after_seconds=retry_s,
                )
            if len(self._ip_day[ip_key]) >= rule.per_ip_per_day:
                raise OwnerQuotaExceeded(
                    f"Daily shared {bucket} quota reached ({rule.per_ip_per_day}/day). Use Chrome Gemini Nano (unlimited) or add your own BYOK key.",
                    bucket=bucket,
                    retry_after_seconds=3600,
                )
            if len(self._global_minute[bucket]) >= rule.global_per_min:
                retry_s = max(1, int(60.0 - (ts - self._global_minute[bucket][0])) + 1)
                raise OwnerQuotaExceeded(
                    f"Shared server {bucket} capacity reached ({rule.global_per_min}/min). Use Chrome Gemini Nano (unlimited) or add your own BYOK key.",
                    bucket=bucket,
                    retry_after_seconds=retry_s,
                )
            if len(self._global_day[bucket]) >= rule.global_per_day:
                raise OwnerQuotaExceeded(
                    f"Daily server {bucket} capacity reached ({rule.global_per_day}/day). Use Chrome Gemini Nano (unlimited) or add your own BYOK key.",
                    bucket=bucket,
                    retry_after_seconds=3600,
                )

            self._ip_minute[ip_key].append(ts)
            self._ip_day[ip_key].append(ts)
            self._global_minute[bucket].append(ts)
            self._global_day[bucket].append(ts)
            if rule.max_concurrent > 0:
                self._in_flight[bucket] += 1

    def release(self, bucket: str) -> None:
        if not self.is_active():
            return
        rule = self._rules.get(bucket)
        if rule is None or rule.max_concurrent <= 0:
            return
        with self._lock:
            if self._in_flight[bucket] > 0:
                self._in_flight[bucket] -= 1

    def trigger_backoff(
        self,
        bucket: str,
        seconds: int | None = None,
        now: float | None = None,
    ) -> None:
        if not self.is_active():
            return
        rule = self._rules.get(bucket)
        duration = seconds if seconds is not None else (rule.backoff_seconds if rule else 45)
        ts = time.monotonic() if now is None else now
        with self._lock:
            self._blocked_until[bucket] = max(
                self._blocked_until.get(bucket, 0.0),
                ts + max(1, duration),
            )

    def snapshot(self, now: float | None = None) -> dict:
        ts = time.monotonic() if now is None else now
        out: dict[str, dict] = {}
        with self._lock:
            for bucket, rule in self._rules.items():
                _prune(self._global_minute[bucket], ts, 60.0)
                _prune(self._global_day[bucket], ts, 86_400.0)
                blocked_s = max(0, int(self._blocked_until.get(bucket, 0.0) - ts))
                out[bucket] = {
                    "global_rpm_used": len(self._global_minute[bucket]),
                    "global_rpm_limit": rule.global_per_min,
                    "global_rpd_used": len(self._global_day[bucket]),
                    "global_rpd_limit": rule.global_per_day,
                    "per_ip_rpm_limit": rule.per_ip_per_min,
                    "per_ip_rpd_limit": rule.per_ip_per_day,
                    "backoff_seconds_remaining": blocked_s,
                }
        return out


OWNER_LIMITER = OwnerQuotaLimiter()
