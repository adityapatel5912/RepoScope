import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_DEMO_REPO,
  callRepoScopeRemote,
  resolveProjectRepoConfig,
  saveProjectRepoConfig,
  type RemoteResponseLike,
} from "../src/remote";

describe("remote.ts", () => {
  it("returns { ok: true, data } when remote responds with 2xx JSON", async () => {
    const invoker = async (
      remoteKey: string,
      options: { path: string; method?: string; body?: string },
    ): Promise<RemoteResponseLike> => {
      assert.equal(remoteKey, "reposcope-api");
      assert.equal(options.path, "/api/forge/project/overview");
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body ?? "{}"), {
        repo_url: DEFAULT_DEMO_REPO,
      });

      return {
        ok: true,
        status: 200,
        json: async () => ({ available: true, node_count: 42 }),
        text: async () => '{"available":true,"node_count":42}',
      };
    };

    const result = await callRepoScopeRemote<{ available: boolean; node_count: number }>(
      invoker,
      "/api/forge/project/overview",
      { repo_url: DEFAULT_DEMO_REPO },
    );

    assert.deepEqual(result, {
      ok: true,
      data: { available: true, node_count: 42 },
    });
  });

  for (const status of [502, 503, 504]) {
    it(`translates HTTP ${status} cold-start response into { ok: false, wakingUp: true } without throwing`, async () => {
      const invoker = async (): Promise<RemoteResponseLike> => ({
        ok: false,
        status,
        statusText: "Bad Gateway",
        json: async () => ({ detail: "Service waking up" }),
        text: async () => "Bad Gateway",
      });

      const result = await callRepoScopeRemote(invoker, "/api/forge/graph", {
        repo_url: DEFAULT_DEMO_REPO,
      });

      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.wakingUp, true);
        assert.equal(result.status, status);
        assert.match(result.message.toLowerCase(), /waking|cold|retry|warm/);
      }
    });
  }

  it("translates network/timeout errors into { ok: false, wakingUp: true } without throwing", async () => {
    const invoker = async (): Promise<RemoteResponseLike> => {
      throw new Error("Request timeout while connecting to upstream");
    };

    const result = await callRepoScopeRemote(invoker, "/api/forge/security", {
      repo_url: DEFAULT_DEMO_REPO,
    });

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.wakingUp, true);
      assert.match(result.message, /timeout/i);
    }
  });

  it("translates 4xx validation errors into { ok: false, wakingUp: false }", async () => {
    const invoker = async (): Promise<RemoteResponseLike> => ({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      json: async () => ({ detail: "Unsupported repository host" }),
      text: async () => JSON.stringify({ detail: "Unsupported repository host" }),
    });

    const result = await callRepoScopeRemote(invoker, "/api/forge/project/overview", {
      repo_url: "https://evil.example.com/a/b",
    });

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.wakingUp, false);
      assert.equal(result.status, 400);
      assert.match(result.message, /Unsupported repository host/);
    }
  });

  it("falls back to DEFAULT_DEMO_REPO when Forge Storage has no repo configured", async () => {
    const storageGet = async (_key: string) => undefined;
    const cfg = await resolveProjectRepoConfig(storageGet, "PROJ");

    assert.equal(cfg.repoUrl, DEFAULT_DEMO_REPO);
    assert.equal(cfg.defaultBranch, "main");
    assert.equal(cfg.isDemoDefault, true);
  });

  it("returns saved repo config from Forge Storage when present", async () => {
    const store = new Map<string, unknown>();
    await saveProjectRepoConfig(
      async (k, v) => {
        store.set(k, v);
      },
      "DEMO",
      {
        repoUrl: "https://bitbucket.org/atlassian/forge-starter",
        defaultBranch: "develop",
      },
    );

    const cfg = await resolveProjectRepoConfig(async (k) => store.get(k), "DEMO");
    assert.equal(cfg.repoUrl, "https://bitbucket.org/atlassian/forge-starter");
    assert.equal(cfg.defaultBranch, "develop");
    assert.equal(cfg.isDemoDefault, false);
  });

  it("rejects malformed repo URLs like https://github.com/owner/.git", async () => {
    await assert.rejects(
      () =>
        saveProjectRepoConfig(
          async () => {},
          "DEMO",
          { repoUrl: "https://github.com/owner/.git" },
        ),
      /owner and repository name/i,
    );
  });
});
