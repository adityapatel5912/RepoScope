import api, { invokeRemote, route, storage } from "@forge/api";
import Resolver from "@forge/resolver";

import { buildIssueImpactRequest, fetchJiraIssueContext } from "./issueMatcher";
import {
  buildIssueBriefAdf,
  buildSubtaskPayload,
  type IssueImpactData,
  type SecurityFindingInput,
} from "./jiraActions";
import { fetchProjectIssuesJql } from "./jiraGraph";
import {
  callRepoScopeRemote,
  resolveProjectRepoConfig,
  saveProjectRepoConfig,
  type RemoteCallResult,
} from "./remote";

const resolver = new Resolver();

function resolveProjectKey(
  payload: Record<string, unknown> | undefined,
  context: Record<string, unknown> | undefined,
): string {
  if (typeof payload?.projectKey === "string" && payload.projectKey.trim()) {
    return payload.projectKey.trim();
  }
  const ext = (context?.extension ?? {}) as Record<string, unknown>;
  const project = (ext.project ?? {}) as Record<string, unknown>;
  if (typeof project.key === "string" && project.key.trim()) {
    return project.key.trim();
  }
  const issue = (ext.issue ?? {}) as Record<string, unknown>;
  const issueKey =
    (typeof payload?.issueKey === "string" ? payload.issueKey : undefined) ||
    (typeof issue.key === "string" ? issue.key : undefined);
  if (issueKey && issueKey.includes("-")) {
    return issueKey.split("-")[0];
  }
  return "DEFAULT";
}

function unwrapRemoteResult(
  res: RemoteCallResult<Record<string, unknown>>,
): Record<string, unknown> {
  if (res.ok) {
    return res.data;
  }
  return {
    wakingUp: res.wakingUp,
    error: res.message,
    status: res.status,
  };
}

resolver.define("getProjectConfig", async ({ payload, context }) => {
  const projectKey = resolveProjectKey(payload, context as Record<string, unknown>);
  const config = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  return { projectKey, ...config };
});

resolver.define("saveProjectConfig", async ({ payload, context }) => {
  const projectKey = resolveProjectKey(payload, context as Record<string, unknown>);
  const saved = await saveProjectRepoConfig(
    (k, v) => storage.set(k, v as Record<string, unknown>),
    projectKey,
    {
      repoUrl: typeof payload?.repoUrl === "string" ? payload.repoUrl : undefined,
      defaultBranch: typeof payload?.defaultBranch === "string" ? payload.defaultBranch : undefined,
    },
  );
  return { projectKey, ...saved };
});

resolver.define("getProjectOverview", async ({ payload, context }) => {
  const projectKey = resolveProjectKey(payload, context as Record<string, unknown>);
  const cfg = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  const repoUrl =
    typeof payload?.repoUrl === "string" && payload.repoUrl.trim()
      ? payload.repoUrl.trim()
      : cfg.repoUrl;

  const result = await callRepoScopeRemote<Record<string, unknown>>(
    invokeRemote,
    "/api/forge/project/overview",
    {
      repo_url: repoUrl,
      force_refresh: Boolean(payload?.forceRefresh),
    },
  );
  return { projectKey, repoUrl, ...unwrapRemoteResult(result) };
});

resolver.define("getIssueImpact", async ({ payload, context }) => {
  const ctx = context as Record<string, unknown>;
  const ext = (ctx?.extension ?? {}) as Record<string, unknown>;
  const extIssue = (ext.issue ?? {}) as Record<string, unknown>;
  const issueKey =
    (typeof payload?.issueKey === "string" && payload.issueKey.trim()) ||
    (typeof extIssue.key === "string" ? extIssue.key : "");

  const issueCtx = issueKey
    ? await fetchJiraIssueContext((u, init) => api.asUser().requestJira(u, init), issueKey)
    : {
        key: "",
        projectKey: resolveProjectKey(payload, ctx),
        summary: typeof payload?.issueSummary === "string" ? payload.issueSummary : "",
        descriptionText:
          typeof payload?.issueDescription === "string" ? payload.issueDescription : "",
      };

  const projectKey = issueCtx.projectKey || resolveProjectKey(payload, ctx);
  const cfg = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  const repoUrl =
    typeof payload?.repoUrl === "string" && payload.repoUrl.trim()
      ? payload.repoUrl.trim()
      : cfg.repoUrl;

  const reqBody = buildIssueImpactRequest({
    repoUrl,
    summary: issueCtx.summary,
    description: issueCtx.descriptionText,
    targetFile: typeof payload?.targetFile === "string" ? payload.targetFile : null,
  });

  const result = await callRepoScopeRemote<Record<string, unknown>>(
    invokeRemote,
    "/api/forge/issue/impact",
    reqBody,
  );
  return {
    projectKey,
    issueKey: issueCtx.key,
    issueSummary: issueCtx.summary,
    repoUrl,
    ...unwrapRemoteResult(result),
  };
});

resolver.define("getGraph", async ({ payload, context }) => {
  const projectKey = resolveProjectKey(payload, context as Record<string, unknown>);
  const cfg = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  const repoUrl =
    typeof payload?.repoUrl === "string" && payload.repoUrl.trim()
      ? payload.repoUrl.trim()
      : cfg.repoUrl;

  const result = await callRepoScopeRemote<Record<string, unknown>>(
    invokeRemote,
    "/api/forge/graph",
    {
      repo_url: repoUrl,
      mode: payload?.mode === "mindmap" ? "mindmap" : "graph",
      include_symbols: payload?.includeSymbols !== false,
      ...(typeof payload?.maxNodes === "number" ? { max_nodes: payload.maxNodes } : {}),
    },
  );
  return { projectKey, repoUrl, ...unwrapRemoteResult(result) };
});

resolver.define("getJiraCodeGraph", async ({ payload, context }) => {
  const projectKey = resolveProjectKey(payload, context as Record<string, unknown>);
  const cfg = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  const repoUrl =
    typeof payload?.repoUrl === "string" && payload.repoUrl.trim()
      ? payload.repoUrl.trim()
      : cfg.repoUrl;

  const issues = await fetchProjectIssuesJql(
    (u, init) => api.asUser().requestJira(u, init),
    projectKey,
  );

  const result = await callRepoScopeRemote<Record<string, unknown>>(
    invokeRemote,
    "/api/forge/jira/graph",
    {
      repo_url: repoUrl,
      project_key: projectKey,
      issues,
    },
  );
  return { projectKey, repoUrl, issueCount: issues.length, ...unwrapRemoteResult(result) };
});

resolver.define("getSecurityScan", async ({ payload, context }) => {
  const projectKey = resolveProjectKey(payload, context as Record<string, unknown>);
  const cfg = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  const repoUrl =
    typeof payload?.repoUrl === "string" && payload.repoUrl.trim()
      ? payload.repoUrl.trim()
      : cfg.repoUrl;

  const result = await callRepoScopeRemote<Record<string, unknown>>(
    invokeRemote,
    "/api/forge/security",
    {
      repo_url: repoUrl,
      include_taint: payload?.includeTaint !== false,
    },
  );
  return { projectKey, repoUrl, ...unwrapRemoteResult(result) };
});

resolver.define("createSecuritySubtask", async ({ payload, context }) => {
  const ctx = context as Record<string, unknown>;
  const ext = (ctx?.extension ?? {}) as Record<string, unknown>;
  const extIssue = (ext.issue ?? {}) as Record<string, unknown>;
  const parentKey =
    (typeof payload?.parentKey === "string" && payload.parentKey.trim()) ||
    (typeof extIssue.key === "string" ? extIssue.key : "");
  if (!parentKey) {
    return { ok: false, error: "parentKey is required to create a remediation sub-task." };
  }

  const projectKey = resolveProjectKey(
    { ...payload, issueKey: parentKey },
    ctx,
  );
  const finding = (payload?.finding ?? {}) as SecurityFindingInput;
  const issuePayload = buildSubtaskPayload(projectKey, parentKey, finding);

  const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(issuePayload),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    return {
      ok: false,
      status: response.status,
      error: `Failed to create Jira sub-task: ${errText || response.statusText}`,
    };
  }

  const created = (await response.json()) as { id?: string; key?: string };
  return { ok: true, id: created.id, key: created.key };
});

resolver.define("postIssueImpactComment", async ({ payload, context }) => {
  const ctx = context as Record<string, unknown>;
  const ext = (ctx?.extension ?? {}) as Record<string, unknown>;
  const extIssue = (ext.issue ?? {}) as Record<string, unknown>;
  const issueKey =
    (typeof payload?.issueKey === "string" && payload.issueKey.trim()) ||
    (typeof extIssue.key === "string" ? extIssue.key : "");
  if (!issueKey) {
    return { ok: false, error: "issueKey is required to post a blast-radius comment." };
  }

  const impact = (payload?.impact ?? {}) as IssueImpactData;
  const adfBody = buildIssueBriefAdf(impact);

  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: adfBody }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    return {
      ok: false,
      status: response.status,
      error: `Failed to post comment on ${issueKey}: ${errText || response.statusText}`,
    };
  }

  const created = (await response.json()) as { id?: string };
  return { ok: true, id: created.id, issueKey };
});

export const handler = resolver.getDefinitions();

const ALLOWED_ROVO_TOOLS = new Set([
  "get-architecture-overview",
  "calculate-blast-radius",
  "get-ast-skeleton",
  "get-hotspots",
  "diff-interface-contracts",
  "scan-repo-security",
]);

/**
 * Handles Rovo Agent & Rovo MCP action invocations by forwarding tool inputs
 * to `/api/forge/mcp/{tool_name}` via Forge Remote.
 */
export async function rovoActionHandler(
  payload: Record<string, unknown>,
  context?: Record<string, unknown>,
): Promise<unknown> {
  const ctx = context ?? {};
  const actionKey =
    (typeof ctx.moduleKey === "string" && ctx.moduleKey) ||
    (typeof payload?.actionKey === "string" && payload.actionKey) ||
    (typeof payload?.toolName === "string" && payload.toolName) ||
    "get-architecture-overview";

  if (!ALLOWED_ROVO_TOOLS.has(actionKey)) {
    return {
      available: false,
      error: `Unknown RepoScope action: ${actionKey}`,
    };
  }

  const projectKey = resolveProjectKey(payload, ctx);
  const cfg = await resolveProjectRepoConfig((k) => storage.get(k), projectKey);
  const repoUrl =
    typeof payload?.repo_url === "string" && payload.repo_url.trim()
      ? payload.repo_url.trim()
      : cfg.repoUrl;

  const result = await callRepoScopeRemote(
    invokeRemote,
    `/api/forge/mcp/${actionKey}`,
    {
      ...payload,
      repo_url: repoUrl,
    },
  );

  if (result.ok) {
    return result.data;
  }

  return {
    available: false,
    wakingUp: result.wakingUp,
    status: result.status,
    message: result.message,
  };
}
