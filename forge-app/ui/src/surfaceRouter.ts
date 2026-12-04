export type ForgeSurface = "project" | "issue" | "macro";

export const WAKEUP_POLL_INTERVAL_MS = 5000;
export const WAKEUP_MAX_BUDGET_MS = 60000;
export const PREVIEW_STORAGE_PREFIX = "reposcope-forge-preview:";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PreviewRepoConfig {
  repoUrl: string;
  defaultBranch: string;
  isDemoDefault: boolean;
}

export interface PreviewFetchResponseLike {
  ok: boolean;
  status: number;
  statusText?: string;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export type PreviewFetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
  },
) => Promise<PreviewFetchResponseLike>;

export type LocalForgeApiOutcome<T> =
  | { kind: "ok"; data: T }
  | { kind: "error"; status: number; error: string }
  | { kind: "fallback" };

/**
 * Returns the localStorage key used to persist per-project repository URLs
 * during local browser preview outside a Forge iframe.
 */
export function previewStorageKey(projectKey?: string): string {
  const cleaned = String(projectKey || "").trim() || "PROJ";
  return `${PREVIEW_STORAGE_PREFIX}${cleaned}`;
}

/**
 * Reads per-project repository configuration from localStorage safely.
 */
export function readPreviewRepoConfig(
  storage: StorageLike | null | undefined,
  projectKey: string | undefined,
  defaultRepoUrl: string,
): PreviewRepoConfig {
  const fallback: PreviewRepoConfig = {
    repoUrl: defaultRepoUrl,
    defaultBranch: "main",
    isDemoDefault: true,
  };
  if (!storage) {
    return fallback;
  }

  try {
    const raw = storage.getItem(previewStorageKey(projectKey));
    if (!raw || !raw.trim()) {
      return fallback;
    }
    const trimmed = raw.trim();
    if (trimmed.startsWith("{")) {
      const parsed = JSON.parse(trimmed) as { repoUrl?: unknown; defaultBranch?: unknown };
      const repoUrl = typeof parsed.repoUrl === "string" ? parsed.repoUrl.trim() : "";
      if (repoUrl) {
        const defaultBranch =
          typeof parsed.defaultBranch === "string" && parsed.defaultBranch.trim()
            ? parsed.defaultBranch.trim()
            : "main";
        return { repoUrl, defaultBranch, isDemoDefault: false };
      }
      return fallback;
    }
    return {
      repoUrl: trimmed,
      defaultBranch: "main",
      isDemoDefault: false,
    };
  } catch {
    return fallback;
  }
}

/**
 * Persists per-project repository configuration to localStorage safely.
 */
export function writePreviewRepoConfig(
  storage: StorageLike | null | undefined,
  projectKey: string | undefined,
  input: { repoUrl?: string; defaultBranch?: string },
  defaultRepoUrl: string,
): PreviewRepoConfig {
  const repoUrl = (input.repoUrl ?? "").trim() || defaultRepoUrl;
  const defaultBranch = (input.defaultBranch ?? "").trim() || "main";
  const next: PreviewRepoConfig = {
    repoUrl,
    defaultBranch,
    isDemoDefault: false,
  };

  if (storage) {
    try {
      storage.setItem(
        previewStorageKey(projectKey),
        JSON.stringify({ repoUrl, defaultBranch }),
      );
    } catch {
      // Ignore storage quota or SecurityError in restricted browser contexts.
    }
  }

  return next;
}

async function parseErrorDetail(response: PreviewFetchResponseLike): Promise<string> {
  try {
    const raw = await response.text();
    if (!raw) {
      return response.statusText || `HTTP ${response.status}`;
    }
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed.detail === "string" && parsed.detail) {
        return parsed.detail;
      }
      if (typeof parsed.error === "string" && parsed.error) {
        return parsed.error;
      }
      if (typeof parsed.message === "string" && parsed.message) {
        return parsed.message;
      }
    } catch {
      // Non-JSON error body; fall through to raw text.
    }
    return raw.slice(0, 300);
  } catch {
    return response.statusText || `HTTP ${response.status}`;
  }
}

/**
 * Calls a local FastAPI `/api/forge/*` endpoint during local browser preview.
 * - Returns `{ kind: "ok", data }` on 2xx JSON responses.
 * - Returns `{ kind: "error", status: 400, error }` on HTTP 400 validation errors.
 * - Returns `{ kind: "fallback" }` on network failures, HTTP 401, or 5xx responses
 *   (e.g. when the local backend is offline or missing `FORGE_DEV_BYPASS=1`).
 */
export async function callLocalForgePreviewApi<T>(
  fetchFn: PreviewFetchLike,
  endpoint: string,
  body: Record<string, unknown>,
): Promise<LocalForgeApiOutcome<T>> {
  let response: PreviewFetchResponseLike;
  try {
    response = await fetchFn(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { kind: "fallback" };
  }

  if (response.status === 400 || response.status === 422) {
    const detail = await parseErrorDetail(response);
    return {
      kind: "error",
      status: response.status,
      error: detail,
    };
  }

  if (response.status === 401 || response.status >= 500 || !response.ok) {
    return { kind: "fallback" };
  }

  try {
    const data = (await response.json()) as T;
    return { kind: "ok", data };
  } catch {
    return { kind: "fallback" };
  }
}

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
