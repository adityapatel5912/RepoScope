import { route, type Route } from "@forge/api";

export type JiraIssueRequester = (
  url: Route,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export interface CodeMentions {
  fileHints: string[];
  symbolHints: string[];
}

export interface IssueImpactRequestPayload {
  repo_url: string;
  issue_summary: string;
  issue_description: string;
  target_file?: string | null;
}

export interface NormalizedJiraIssueContext {
  key: string;
  projectKey: string;
  summary: string;
  descriptionText: string;
}

const FILE_PATH_REGEX =
  /\b(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:py|ts|tsx|js|jsx|go|rs|java|kt|rb|php|cs|cpp|c|h|yml|yaml|json|md)\b/g;
const BACKTICK_TOKEN_REGEX = /`([A-Za-z_][A-Za-z0-9_./:-]{1,80})`/g;
const SYMBOL_REGEX = /\b(?:[a-z][a-z0-9]*_[a-z0-9_]+|[A-Z][a-zA-Z0-9]{2,}|[a-z]+[A-Z][a-zA-Z0-9]+)\b/g;

/**
 * Recursively extracts plain text from a Jira Atlassian Document Format (ADF) node
 * or passes through plain string descriptions safely.
 */
export function extractTextFromAdf(node: unknown): string {
  if (node == null) {
    return "";
  }
  if (typeof node === "string") {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map((item) => extractTextFromAdf(item)).filter(Boolean).join(" ");
  }
  if (typeof node !== "object") {
    return "";
  }

  const record = node as Record<string, unknown>;
  const nodeType = typeof record.type === "string" ? record.type : "";
  if (nodeType === "text" && typeof record.text === "string") {
    return record.text;
  }
  if (nodeType === "hardBreak") {
    return "\n";
  }

  const attrs = record.attrs as Record<string, unknown> | undefined;
  if (nodeType === "mention" && attrs && typeof attrs.text === "string") {
    return attrs.text;
  }
  if (nodeType === "inlineCard" && attrs && typeof attrs.url === "string") {
    return attrs.url;
  }

  if (Array.isArray(record.content)) {
    const joined = record.content
      .map((child) => extractTextFromAdf(child))
      .filter((part) => part.length > 0)
      .join(nodeType === "doc" ? "\n" : "");
    return joined;
  }

  return "";
}

/**
 * Extracts file path and symbol identifier hints from Jira issue text
 * to help match code graph nodes and display local context in the Issue Panel.
 */
export function extractCodeMentions(summary: string, description: string): CodeMentions {
  const combined = `${summary || ""}\n${description || ""}`;
  const fileSet = new Set<string>();
  const symbolSet = new Set<string>();

  for (const match of combined.matchAll(FILE_PATH_REGEX)) {
    const path = match[0];
    fileSet.add(path);
    const slashIdx = path.lastIndexOf("/");
    if (slashIdx >= 0 && slashIdx < path.length - 1) {
      fileSet.add(path.slice(slashIdx + 1));
    }
  }

  for (const match of combined.matchAll(BACKTICK_TOKEN_REGEX)) {
    const token = match[1];
    if (token.includes(".") || token.includes("/")) {
      fileSet.add(token);
    } else {
      symbolSet.add(token);
    }
  }

  for (const match of combined.matchAll(SYMBOL_REGEX)) {
    symbolSet.add(match[0]);
  }

  return {
    fileHints: Array.from(fileSet),
    symbolHints: Array.from(symbolSet),
  };
}

/**
 * Builds the request payload expected by `POST /api/forge/issue/impact`.
 */
export function buildIssueImpactRequest(params: {
  repoUrl: string;
  summary?: string;
  description?: unknown;
  targetFile?: string | null;
}): IssueImpactRequestPayload {
  const payload: IssueImpactRequestPayload = {
    repo_url: params.repoUrl,
    issue_summary: (params.summary ?? "").trim(),
    issue_description: extractTextFromAdf(params.description).trim(),
  };
  if (params.targetFile) {
    payload.target_file = params.targetFile;
  }
  return payload;
}

/**
 * Fetches a Jira issue's summary, ADF description, and project key via Jira REST v3.
 */
export async function fetchJiraIssueContext(
  requestJira: JiraIssueRequester,
  issueKey: string,
): Promise<NormalizedJiraIssueContext> {
  const cleanKey = String(issueKey || "").trim();
  if (!cleanKey) {
    throw new Error("issueKey is required");
  }

  const response = await requestJira(
    route`/rest/api/3/issue/${cleanKey}?fields=summary,description,project`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Failed to fetch Jira issue ${cleanKey} (HTTP ${response.status}): ${errText}`);
  }

  const raw = (await response.json()) as {
    key?: string;
    fields?: {
      summary?: string;
      description?: unknown;
      project?: { key?: string };
    };
  };

  const resolvedKey = raw.key ?? cleanKey;
  const fallbackProject = resolvedKey.includes("-") ? resolvedKey.split("-")[0] : "";

  return {
    key: resolvedKey,
    projectKey: raw.fields?.project?.key ?? fallbackProject,
    summary: raw.fields?.summary ?? "",
    descriptionText: extractTextFromAdf(raw.fields?.description),
  };
}
