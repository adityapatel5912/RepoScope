import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  WAKEUP_MAX_BUDGET_MS,
  WAKEUP_POLL_INTERVAL_MS,
  callLocalForgePreviewApi,
  nextWakeupDelayMs,
  previewStorageKey,
  readPreviewRepoConfig,
  selectSurfaceFromModuleKey,
  writePreviewRepoConfig,
  type StorageLike,
} from "../ui/src/surfaceRouter";

describe("surfaceRouter.ts", () => {
  it("maps Forge module keys to their target UI surfaces", () => {
    assert.equal(selectSurfaceFromModuleKey("reposcope-project-page"), "project");
    assert.equal(selectSurfaceFromModuleKey("reposcope-issue-panel"), "issue");
    assert.equal(selectSurfaceFromModuleKey("reposcope-arch-macro"), "macro");
  });

  it("handles prefixed/suffixed Forge module ARIs and falls back to 'project'", () => {
    assert.equal(selectSurfaceFromModuleKey("ari:cloud:ecosystem::extension/reposcope-issue-panel"), "issue");
    assert.equal(selectSurfaceFromModuleKey("ari:cloud:ecosystem::extension/reposcope-arch-macro"), "macro");
    assert.equal(selectSurfaceFromModuleKey("unknown-module"), "project");
    assert.equal(selectSurfaceFromModuleKey(""), "project");
  });

  it("computes 5000ms cold-start wakeup polling bounded by 60000ms total budget", () => {
    assert.equal(WAKEUP_POLL_INTERVAL_MS, 5000);
    assert.equal(WAKEUP_MAX_BUDGET_MS, 60000);

    assert.equal(nextWakeupDelayMs(0), 5000);
    assert.equal(nextWakeupDelayMs(1), 5000);
    assert.equal(nextWakeupDelayMs(11), 5000);
    assert.equal(nextWakeupDelayMs(12), 0);
    assert.equal(nextWakeupDelayMs(25), 0);

    // Also bounds by explicit elapsed time when provided
    assert.equal(nextWakeupDelayMs(0, 57000), 3000);
    assert.equal(nextWakeupDelayMs(0, 60000), 0);
  });

  it("persists per-project repoUrl in StorageLike under reposcope-forge-preview:${projectKey} with safe try/catch", () => {
    const DEFAULT_REPO = "https://github.com/adityapatel5912/RepoScope";
    const backing = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => backing.get(k) ?? null,
      setItem: (k, v) => {
        backing.set(k, v);
      },
    };

    assert.equal(previewStorageKey("DEMO"), "reposcope-forge-preview:DEMO");
    assert.equal(previewStorageKey(""), "reposcope-forge-preview:PROJ");

    // Empty storage falls back to default repo with isDemoDefault = true
    const initial = readPreviewRepoConfig(storage, "DEMO", DEFAULT_REPO);
    assert.deepEqual(initial, {
      repoUrl: DEFAULT_REPO,
      defaultBranch: "main",
      isDemoDefault: true,
    });

    // Persisting a custom repo for DEMO does not affect OTHER project
    const saved = writePreviewRepoConfig(
      storage,
      "DEMO",
      { repoUrl: "https://github.com/fastapi/fastapi", defaultBranch: "master" },
      DEFAULT_REPO,
    );
    assert.deepEqual(saved, {
      repoUrl: "https://github.com/fastapi/fastapi",
      defaultBranch: "master",
      isDemoDefault: false,
    });

    assert.deepEqual(readPreviewRepoConfig(storage, "DEMO", DEFAULT_REPO), {
      repoUrl: "https://github.com/fastapi/fastapi",
      defaultBranch: "master",
      isDemoDefault: false,
    });
    assert.equal(readPreviewRepoConfig(storage, "OTHER", DEFAULT_REPO).isDemoDefault, true);

    // Also accepts legacy raw URL strings stored under the key
    backing.set("reposcope-forge-preview:RAW", "https://bitbucket.org/atlassian/forge-starter-app");
    assert.deepEqual(readPreviewRepoConfig(storage, "RAW", DEFAULT_REPO), {
      repoUrl: "https://bitbucket.org/atlassian/forge-starter-app",
      defaultBranch: "main",
      isDemoDefault: false,
    });

    // Safe try/catch when localStorage throws SecurityError / QuotaExceededError
    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    assert.deepEqual(readPreviewRepoConfig(brokenStorage, "DEMO", DEFAULT_REPO), {
      repoUrl: DEFAULT_REPO,
      defaultBranch: "main",
      isDemoDefault: true,
    });
    assert.deepEqual(
      writePreviewRepoConfig(
        brokenStorage,
        "DEMO",
        { repoUrl: "https://github.com/fastapi/fastapi" },
        DEFAULT_REPO,
      ),
      {
        repoUrl: "https://github.com/fastapi/fastapi",
        defaultBranch: "main",
        isDemoDefault: false,
      },
    );
  });

  it("callLocalForgePreviewApi returns data on 200, error object on 400, and fallback signal on 401/5xx/network failure", async () => {
    // 200 OK
    const okRes = await callLocalForgePreviewApi<{ ok: boolean; node_count: number }>(
      async (url, init) => {
        assert.equal(url, "/api/forge/project/overview");
        assert.equal(init.method, "POST");
        assert.equal(init.headers["Content-Type"], "application/json");
        assert.deepEqual(JSON.parse(init.body), { repo_url: "https://github.com/a/b" });
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => ({ ok: true, node_count: 12 }),
          text: async () => '{"ok":true,"node_count":12}',
        };
      },
      "/api/forge/project/overview",
      { repo_url: "https://github.com/a/b" },
    );
    assert.deepEqual(okRes, { kind: "ok", data: { ok: true, node_count: 12 } });

    // 400 Bad Request -> clean error (no fixture fallback)
    const badReq = await callLocalForgePreviewApi(
      async () => ({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: async () => ({ detail: "Invalid repository URL" }),
        text: async () => JSON.stringify({ detail: "Invalid repository URL" }),
      }),
      "/api/forge/project/overview",
      { repo_url: "https://evil.example.com/a/b" },
    );
    assert.deepEqual(badReq, {
      kind: "error",
      status: 400,
      error: "Invalid repository URL",
    });

    // 401 Unauthorized (e.g. FORGE_DEV_BYPASS not enabled) -> seamless fallback
    const unauth = await callLocalForgePreviewApi(
      async () => ({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        json: async () => ({ detail: "Missing Authorization header" }),
        text: async () => '{"detail":"Missing Authorization header"}',
      }),
      "/api/forge/graph",
      { repo_url: "https://github.com/a/b" },
    );
    assert.deepEqual(unauth, { kind: "fallback" });

    // 502/500 proxy error -> seamless fallback
    const serverErr = await callLocalForgePreviewApi(
      async () => ({
        ok: false,
        status: 502,
        statusText: "Bad Gateway",
        json: async () => ({}),
        text: async () => "Bad Gateway",
      }),
      "/api/forge/security",
      { repo_url: "https://github.com/a/b" },
    );
    assert.deepEqual(serverErr, { kind: "fallback" });

    // Network error -> seamless fallback
    const netErr = await callLocalForgePreviewApi(
      async () => {
        throw new Error("ECONNREFUSED");
      },
      "/api/forge/jira/graph",
      { repo_url: "https://github.com/a/b" },
    );
    assert.deepEqual(netErr, { kind: "fallback" });
  });
});
