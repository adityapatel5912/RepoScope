import React, { useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, AlertTriangle } from "lucide-react";
import {
  WAKEUP_MAX_BUDGET_MS,
  nextWakeupDelayMs,
} from "../surfaceRouter";

export interface ColdStartBannerProps {
  wakingUp: boolean;
  message?: string;
  onRetry: () => void;
}

export const ColdStartBanner: React.FC<ColdStartBannerProps> = ({
  wakingUp,
  message,
  onRetry,
}) => {
  const [attempt, setAttempt] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [countdownSec, setCountdownSec] = useState(5);
  const [exhausted, setExhausted] = useState(false);

  const onRetryRef = useRef(onRetry);
  onRetryRef.current = onRetry;

  useEffect(() => {
    if (!wakingUp) {
      setAttempt(0);
      setElapsedMs(0);
      setCountdownSec(5);
      setExhausted(false);
      return;
    }

    const delayMs = nextWakeupDelayMs(attempt, elapsedMs);
    if (delayMs <= 0) {
      setExhausted(true);
      setCountdownSec(0);
      return;
    }

    setExhausted(false);
    setCountdownSec(Math.ceil(delayMs / 1000));

    const startedAt = Date.now();
    const tickTimer = window.setInterval(() => {
      const remaining = Math.max(0, delayMs - (Date.now() - startedAt));
      setCountdownSec(Math.ceil(remaining / 1000));
    }, 250);

    const retryTimer = window.setTimeout(() => {
      const nextAttempt = attempt + 1;
      const nextElapsed = elapsedMs + delayMs;
      setAttempt(nextAttempt);
      setElapsedMs(nextElapsed);
      onRetryRef.current();
    }, delayMs);

    return () => {
      window.clearInterval(tickTimer);
      window.clearTimeout(retryTimer);
    };
  }, [wakingUp, attempt, elapsedMs]);

  if (!wakingUp) {
    return null;
  }

  const maxSec = Math.round(WAKEUP_MAX_BUDGET_MS / 1000);
  const elapsedSec = Math.min(maxSec, Math.round(elapsedMs / 1000));

  const handleManualRetry = () => {
    setAttempt(0);
    setElapsedMs(0);
    setExhausted(false);
    onRetry();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-atlassian-amberSoft px-3.5 py-2.5 text-xs text-atlassian-ink shadow-sm"
    >
      <div className="flex items-start gap-2.5">
        {exhausted ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-atlassian-amber" />
        ) : (
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-atlassian-amber" />
        )}
        <div>
          <div className="font-semibold text-atlassian-ink">
            {exhausted
              ? "RepoScope engine warm-up timed out (60s)"
              : "Waking up RepoScope analysis engine (cold start)"}
          </div>
          <div className="mt-0.5 text-atlassian-subtle">
            {message ||
              "Free-tier Render service is booting. Your request will resume automatically."}
          </div>
          {!exhausted && (
            <div className="mt-1 font-mono text-[11px] text-atlassian-amber tabular-nums">
              Auto-retrying in {countdownSec}s · Elapsed {elapsedSec}s / {maxSec}s
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleManualRetry}
        className="inline-flex items-center gap-1.5 rounded border border-amber-400 bg-white px-2.5 py-1.5 text-xs font-medium text-atlassian-ink transition hover:bg-amber-50"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry Now
      </button>
    </div>
  );
};
