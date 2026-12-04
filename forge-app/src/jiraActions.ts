export interface AdfTextNode {
  type: "text";
  text: string;
  marks?: Array<{ type: "strong" | "code" | "em" }>;
}

export interface AdfParagraphNode {
  type: "paragraph";
  content: AdfTextNode[];
}

export interface AdfHeadingNode {
  type: "heading";
  attrs: { level: number };
  content: AdfTextNode[];
}

export interface AdfBulletListNode {
  type: "bulletList";
  content: Array<{
    type: "listItem";
    content: AdfParagraphNode[];
  }>;
}

export interface AdfCodeBlockNode {
  type: "codeBlock";
  attrs?: { language?: string };
  content: Array<{ type: "text"; text: string }>;
}

export type AdfBlockNode =
  | AdfParagraphNode
  | AdfHeadingNode
  | AdfBulletListNode
  | AdfCodeBlockNode;

export interface AdfDocument {
  type: "doc";
  version: 1;
  content: AdfBlockNode[];
}

export interface SecurityFindingInput {
  title?: string;
  kind?: string;
  type?: string;
  severity?: string;
  file?: string;
  line?: number;
  detail?: string;
  suggestion?: string;
  cwe?: string;
  engine?: string;
  patch_diff?: string;
  patch_preview?: { diff?: string; explanation?: string } | string;
}

export interface JiraSubtaskPayload {
  fields: {
    project: { key: string };
    parent: { key: string };
    issuetype: { name: "Sub-task" };
    summary: string;
    description: AdfDocument;
    labels: string[];
  };
}

export interface BlastRadiusHopNode {
  id?: string;
  label?: string;
  file?: string;
  type?: string;
}

export interface BlastRadiusHop {
  hop: number;
  label?: string;
  nodes?: BlastRadiusHopNode[];
}

export interface IssueImpactData {
  matched_target?: string | null;
  target?: { label?: string; file?: string };
  blast_radius?: {
    target?: { label?: string; file?: string };
    risk_level?: string;
    risk_score?: number;
    total_impacted?: number;
    direct_impacts?: BlastRadiusHopNode[];
    transitive_impacts?: BlastRadiusHopNode[];
    hops?: BlastRadiusHop[];
    api_boundaries?: BlastRadiusHopNode[];
    test_gaps?: BlastRadiusHopNode[];
    suggested_tests?: string[];
  } | null;
  risk_level?: string;
  risk_score?: number;
  hops?: BlastRadiusHop[];
  direct_impacts?: BlastRadiusHopNode[];
  transitive_impacts?: BlastRadiusHopNode[];
  suggested_tests?: string[];
  impacted_tests?: string[];
}

const SECRET_PATTERNS: RegExp[] = [
  /ghp_[A-Za-z0-9]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /sk-or-[A-Za-z0-9_-]{16,}/g,
  /sk-ant-[A-Za-z0-9_-]{16,}/g,
  /gsk_[A-Za-z0-9]{16,}/g,
  /nvapi-[A-Za-z0-9_-]{16,}/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
];

const ASSIGNMENT_SECRET_REGEX =
  /(\b(?:api[_-]?key|secret|password|passwd|pwd|token|auth[_-]?token)\b\s*[:=]\s*["'])([^"'\r\n]{8,})(["'])/gi;

/**
 * Redacts raw credential tokens before posting finding details to Jira issues.
 */
export function redactPotentialSecrets(input: string): string {
  let out = String(input ?? "");
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match) => {
      if (match.startsWith("-----BEGIN")) {
        return "<redacted-private-key>";
      }
      return `${match.slice(0, 4)}<redacted>`;
    });
  }
  out = out.replace(
    ASSIGNMENT_SECRET_REGEX,
    (_m, prefix: string, value: string, suffix: string) =>
      value.includes("<redacted>") ? `${prefix}${value}${suffix}` : `${prefix}<redacted>${suffix}`,
  );
  return out;
}

function paragraph(nodes: AdfTextNode[]): AdfParagraphNode {
  return { type: "paragraph", content: nodes };
}

function textNode(text: string, mark?: "strong" | "code" | "em"): AdfTextNode {
  return mark ? { type: "text", text, marks: [{ type: mark }] } : { type: "text", text };
}

function bulletList(items: AdfParagraphNode[]): AdfBulletListNode {
  return {
    type: "bulletList",
    content: items.map((p) => ({ type: "listItem", content: [p] })),
  };
}

/**
 * Builds a Jira REST v3 Sub-task creation payload with an ADF description
 * and all secret literals redacted.
 */
export function buildSubtaskPayload(
  projectKey: string,
  parentKey: string,
  finding: SecurityFindingInput,
): JiraSubtaskPayload {
  const severity = (finding.severity || "medium").toUpperCase();
  const kind = finding.kind || finding.type || finding.engine || "SECURITY";
  const file = finding.file || "unknown";
  const line = typeof finding.line === "number" ? finding.line : 1;
  const title = redactPotentialSecrets(finding.title || `${kind} finding`);
  const detail = redactPotentialSecrets(
    finding.detail || "Potential security or breaking issue detected by RepoScope.",
  );
  const suggestion = redactPotentialSecrets(
    finding.suggestion || "Review affected symbol and apply defensive remediation.",
  );

  const rawSummary = `[${severity}] ${title} (${file}:${line})`;
  const summary = rawSummary.length > 250 ? `${rawSummary.slice(0, 247)}...` : rawSummary;

  const metaItems: AdfParagraphNode[] = [
    paragraph([textNode("Severity: ", "strong"), textNode(severity)]),
    paragraph([textNode("Location: ", "strong"), textNode(`${file}:${line}`, "code")]),
    paragraph([textNode("Category: ", "strong"), textNode(kind)]),
  ];
  if (finding.cwe) {
    metaItems.push(paragraph([textNode("CWE: ", "strong"), textNode(finding.cwe)]));
  }

  const content: AdfBlockNode[] = [
    {
      type: "heading",
      attrs: { level: 3 },
      content: [textNode("RepoScope Security Remediation")],
    },
    bulletList(metaItems),
    paragraph([textNode("Finding: ", "strong"), textNode(detail)]),
    paragraph([textNode("Recommendation: ", "strong"), textNode(suggestion)]),
  ];

  const patchText =
    finding.patch_diff ||
    (typeof finding.patch_preview === "string"
      ? finding.patch_preview
      : finding.patch_preview?.diff);

  if (patchText) {
    content.push({
      type: "codeBlock",
      attrs: { language: "diff" },
      content: [{ type: "text", text: redactPotentialSecrets(patchText) }],
    });
  }

  return {
    fields: {
      project: { key: projectKey },
      parent: { key: parentKey },
      issuetype: { name: "Sub-task" },
      summary,
      description: {
        type: "doc",
        version: 1,
        content,
      },
      labels: ["reposcope", "security"],
    },
  };
}

function formatNodeName(node: BlastRadiusHopNode): string {
  return node.file || node.label || node.id || "unknown";
}

/**
 * Builds a Jira REST v3 ADF comment document summarizing matched target,
 * risk level, 3-hop impacted files, and impacted tests.
 */
export function buildIssueBriefAdf(impact: IssueImpactData): AdfDocument {
  const br = impact.blast_radius ?? impact;
  const matchedTarget =
    impact.matched_target || br.target?.file || br.target?.label || "No direct target matched";
  const riskLevel = (br.risk_level || "low").toUpperCase();
  const riskScoreText =
    typeof br.risk_score === "number" ? ` (${br.risk_score}/10)` : "";

  const hops: BlastRadiusHop[] = Array.isArray(br.hops) && br.hops.length > 0
    ? br.hops
    : [
        { hop: 1, label: "Direct Impacts (Hop 1)", nodes: br.direct_impacts ?? [] },
        { hop: 2, label: "Transitive Impacts (Hop 2-3)", nodes: br.transitive_impacts ?? [] },
      ];

  const hopBullets: AdfParagraphNode[] = hops.map((hop) => {
    const names = (hop.nodes ?? []).slice(0, 10).map(formatNodeName);
    const listText = names.length > 0 ? names.join(", ") : "None";
    return paragraph([
      textNode(`Hop ${hop.hop}: `, "strong"),
      textNode(listText),
    ]);
  });

  const tests = br.suggested_tests ?? impact.suggested_tests ?? impact.impacted_tests ?? [];
  const testText = tests.length > 0 ? tests.slice(0, 8).join(", ") : "No matching test files found";

  const content: AdfBlockNode[] = [
    {
      type: "heading",
      attrs: { level: 3 },
      content: [textNode("RepoScope 3-Hop Blast Radius Brief")],
    },
    paragraph([
      textNode("Matched Target: ", "strong"),
      textNode(matchedTarget, "code"),
      textNode(" | Risk Level: ", "strong"),
      textNode(`${riskLevel}${riskScoreText}`),
    ]),
    bulletList(hopBullets),
    paragraph([
      textNode("Impacted / Suggested Tests: ", "strong"),
      textNode(testText),
    ]),
  ];

  return {
    type: "doc",
    version: 1,
    content,
  };
}
