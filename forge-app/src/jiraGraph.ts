import { route, type Route } from "@forge/api";

export interface JiraIssueLink {
  type: string;
  target_key: string;
}

export interface NormalizedJiraIssue {
  key: string;
  summary: string;
  status: string;
  issue_type: string;
  parent_key: string | null;
  links: JiraIssueLink[];
}

export type JiraSearchRequester = (
  url: Route,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

interface RawJiraIssueLink {
  type?: {
    name?: string;
    outward?: string;
    inward?: string;
  };
  outwardIssue?: { key?: string };
  inwardIssue?: { key?: string };
}

interface RawJiraIssue {
  key?: string;
  fields?: {
    summary?: string;
    status?: { name?: string };
    issuetype?: { name?: string };
    parent?: { key?: string } | null;
    issuelinks?: RawJiraIssueLink[];
  };
}

function normalizeLinkType(rawType: string | undefined): string {
  const lower = (rawType || "relates_to").trim().toLowerCase();
  if (lower.includes("blocked by") || lower === "is_blocked_by" || lower === "blocked_by") {
    return "is_blocked_by";
  }
  if (lower.includes("block")) {
    return "blocks";
  }
  if (lower.includes("relat")) {
    return "relates_to";
  }
  return lower.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "relates_to";
}

/**
 * Normalizes raw issues from Jira `POST /rest/api/3/search/jql` into
 * the compact schema consumed by `POST /api/forge/jira/graph`.
 */
export function normalizeJqlIssues(rawIssues: unknown[]): NormalizedJiraIssue[] {
  if (!Array.isArray(rawIssues)) {
    return [];
  }

  const out: NormalizedJiraIssue[] = [];
  for (const item of rawIssues) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const raw = item as RawJiraIssue;
    const key = typeof raw.key === "string" ? raw.key.trim() : "";
    if (!key) {
      continue;
    }

    const fields = raw.fields ?? {};
    const links: JiraIssueLink[] = [];
    for (const link of fields.issuelinks ?? []) {
      if (link.outwardIssue?.key) {
        links.push({
          type: normalizeLinkType(link.type?.outward || link.type?.name),
          target_key: link.outwardIssue.key,
        });
      }
      if (link.inwardIssue?.key) {
        links.push({
          type: normalizeLinkType(link.type?.inward || link.type?.name),
          target_key: link.inwardIssue.key,
        });
      }
    }

    out.push({
      key,
      summary: typeof fields.summary === "string" ? fields.summary : "",
      status: fields.status?.name ?? "Unknown",
      issue_type: fields.issuetype?.name ?? "Task",
      parent_key: fields.parent?.key ?? null,
      links,
    });
  }

  return out;
}

/**
 * Queries Jira issues for a project using the non-deprecated `POST /rest/api/3/search/jql` API.
 */
export async function fetchProjectIssuesJql(
  requestJira: JiraSearchRequester,
  projectKey: string,
): Promise<NormalizedJiraIssue[]> {
  const cleanKey = String(projectKey || "").trim();
  if (!/^[A-Za-z0-9_]+$/.test(cleanKey)) {
    throw new Error(`Invalid Jira project key: ${projectKey}`);
  }

  const response = await requestJira(route`/rest/api/3/search/jql`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jql: `project = "${cleanKey}" ORDER BY updated DESC`,
      maxResults: 100,
      fields: ["summary", "status", "issuetype", "parent", "issuelinks", "description"],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Jira JQL search failed (HTTP ${response.status}): ${errText}`);
  }

  const payload = (await response.json()) as { issues?: unknown[] };
  return normalizeJqlIssues(payload.issues ?? []);
}
