export type ForgeSurface = "project" | "issue" | "macro";

export const WAKEUP_POLL_INTERVAL_MS = 5000;
export const WAKEUP_MAX_BUDGET_MS = 60000;

/**
 * Routes a Forge moduleKey (or full extension ARI) to one of the three UI surfaces.
 */
export function selectSurfaceFromModuleKey(moduleKey: string): ForgeSurface {
  const normalized = String(moduleKey || "").trim().toLowerCase();
  if (
    normalized === "reposcope-issue-panel" ||
    normalized.endsWith("/reposcope-issue-panel") ||
    normalized.includes("issue-panel")
  ) {
    return "issue";
  }
  if (
    normalized === "reposcope-arch-macro" ||
    normalized.endsWith("/reposcope-arch-macro") ||
    normalized.includes("arch-macro")
  ) {
    return "macro";
  }
  return "project";
}

/**
 * Returns the next cold-start polling delay in milliseconds (5000ms per step,
 * bounded to a 60000ms total retry budget). Returns 0 when the budget is exhausted.
 */
export function nextWakeupDelayMs(attempt: number, elapsedMs?: number): number {
  const safeAttempt = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
  const elapsed =
    typeof elapsedMs === "number" && Number.isFinite(elapsedMs)
      ? Math.max(0, elapsedMs)
      : safeAttempt * WAKEUP_POLL_INTERVAL_MS;

  if (elapsed >= WAKEUP_MAX_BUDGET_MS) {
    return 0;
  }

  return Math.min(WAKEUP_POLL_INTERVAL_MS, WAKEUP_MAX_BUDGET_MS - elapsed);
}
