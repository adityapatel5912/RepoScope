export const DEFAULT_DEMO_REPO = "https://github.com/adityapatel5912/RepoScope";
export const DEFAULT_BRANCH = "main";

export interface RemoteResponseLike {
  ok: boolean;
  status: number;
  statusText?: string;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export interface RemoteInvokeOptions {
  path: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export type RemoteInvoker = (
  remoteKey: string,
  options: RemoteInvokeOptions,
) => Promise<RemoteResponseLike>;

export type RemoteCallResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; wakingUp: boolean; status: number; message: string };

export interface ProjectRepoConfig {
  repoUrl: string;
  defaultBranch: string;
  isDemoDefault: boolean;
}

export type StorageGetter = (key: string) => Promise<unknown>;
export type StorageSetter = (key: string, value: unknown) => Promise<void>;

const COLD_START_STATUSES = new Set([502, 503, 504]);

export function projectConfigStorageKey(projectKey: string): string {
  const cleaned = String(projectKey || "default").trim().toUpperCase();
  return `project:${cleaned || "DEFAULT"}`;
}

function isColdStartError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /timeout|timed out|etimedout|econnreset|econnrefused|network|fetch failed|abort|502|503|504/i.test(
    msg,
  );
}

async function extractErrorMessage(response: RemoteResponseLike): Promise<string> {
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
      if (typeof parsed.message === "string" && parsed.message) {
        return parsed.message;
      }
      if (typeof parsed.error === "string" && parsed.error) {
        return parsed.error;
      }
    } catch {
      // Non-JSON error body; fall back to raw text.
    }
    return raw.slice(0, 300);
  } catch {
    return response.statusText || `HTTP ${response.status}`;
  }
}

/**
 * Calls RepoScope's Forge Remote backend and translates Render cold starts
 * (502/503/504 or upstream timeouts) into a structured `{ wakingUp: true }` response.
 */
export async function callRepoScopeRemote<T = unknown>(
  invoker: RemoteInvoker,
  path: string,
  body: unknown,
  remoteKey = "reposcope-api",
): Promise<RemoteCallResult<T>> {
  let response: RemoteResponseLike;
  try {
    response = await invoker(remoteKey, {
      path,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err ?? "Upstream error");
    const waking = isColdStartError(err);
    return {
      ok: false,
      wakingUp: waking,
      status: 504,
      message: waking
        ? `RepoScope engine is waking up from cold start (${rawMsg}). Please retry in a few seconds.`
        : rawMsg,
    };
  }

  if (COLD_START_STATUSES.has(response.status)) {
    return {
      ok: false,
      wakingUp: true,
      status: response.status,
      message: `RepoScope engine is waking up from Render cold start (HTTP ${response.status}). Retrying automatically...`,
    };
  }

  if (!response.ok) {
    const message = await extractErrorMessage(response);
    return {
      ok: false,
      wakingUp: false,
      status: response.status,
      message,
    };
  }

  try {
    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid JSON response";
    return {
      ok: false,
      wakingUp: false,
      status: response.status,
      message: `Failed to parse RepoScope response: ${message}`,
    };
  }
}

/**
 * Reads the repository configuration for a Jira project from Forge Storage,
 * falling back to DEFAULT_DEMO_REPO so judges get immediate results out of the box.
 */
export async function resolveProjectRepoConfig(
  storageGet: StorageGetter,
  projectKey: string,
): Promise<ProjectRepoConfig> {
  try {
    const raw = await storageGet(projectConfigStorageKey(projectKey));
    if (raw && typeof raw === "object") {
      const record = raw as Record<string, unknown>;
      const repoUrl = typeof record.repoUrl === "string" ? record.repoUrl.trim() : "";
      const defaultBranch =
        typeof record.defaultBranch === "string" && record.defaultBranch.trim()
          ? record.defaultBranch.trim()
          : DEFAULT_BRANCH;
      if (repoUrl) {
        return {
          repoUrl,
          defaultBranch,
          isDemoDefault: false,
        };
      }
    }
  } catch {
    // Fall back gracefully to the demo repository if storage is unavailable.
  }

  return {
    repoUrl: DEFAULT_DEMO_REPO,
    defaultBranch: DEFAULT_BRANCH,
    isDemoDefault: true,
  };
}

/**
 * Validates and persists a GitHub or Bitbucket repository URL for a Jira project.
 */
export async function saveProjectRepoConfig(
  storageSet: StorageSetter,
  projectKey: string,
  input: { repoUrl?: string; defaultBranch?: string },
): Promise<ProjectRepoConfig> {
  const rawUrl = (input.repoUrl ?? "").trim();
  const repoUrl = rawUrl || DEFAULT_DEMO_REPO;
  let parsed: URL;
  try {
    parsed = new URL(repoUrl);
  } catch {
    throw new Error("Repository URL must be a valid https:// GitHub or Bitbucket URL.");
  }

  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== "https:" || (host !== "github.com" && host !== "bitbucket.org")) {
    throw new Error("Only public https://github.com/... or https://bitbucket.org/... URLs are supported.");
  }

  const cleanedPath = parsed.pathname.replace(/\/+$/, "").replace(/\.git$/i, "");
  const segments = cleanedPath.split("/").filter(Boolean);
  if (segments.length < 2) {
    throw new Error("Repository URL must include both owner and repository name.");
  }

  const normalizedUrl = `https://${host}/${segments[0]}/${segments[1]}`;
  const defaultBranch = (input.defaultBranch ?? "").trim() || DEFAULT_BRANCH;

  await storageSet(projectConfigStorageKey(projectKey), {
    repoUrl: normalizedUrl,
    defaultBranch,
  });

  return {
    repoUrl: normalizedUrl,
    defaultBranch,
    isDemoDefault: false,
  };
}
