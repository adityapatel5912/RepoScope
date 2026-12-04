import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildSubtaskPayload, buildIssueBriefAdf } from "../src/jiraActions";
import { fetchProjectIssuesJql, normalizeJqlIssues } from "../src/jiraGraph";
import {
  extractTextFromAdf,
  extractCodeMentions,
  buildIssueImpactRequest,
} from "../src/issueMatcher";

describe("jiraActions.ts", () => {
  it("buildSubtaskPayload produces valid Jira v3 sub-task payload with redacted secrets", () => {
    const payload = buildSubtaskPayload("PROJ", "PROJ-42", {
      severity: "critical",
      kind: "SECRET",
      file: "backend/config.py",
      line: 18,
      detail: "Hardcoded GitHub PAT ghp_abcdefghijklmnopqrstuvwxyz1234567890 found",
      suggestion: "Move token to environment variables or secret manager",
      cwe: "CWE-798",
    });

    assert.equal(payload.fields.project.key, "PROJ");
    assert.equal(payload.fields.parent.key, "PROJ-42");
    assert.equal(payload.fields.issuetype.name, "Sub-task");
    assert.match(payload.fields.summary, /CRITICAL/);
    assert.match(payload.fields.summary, /backend\/config\.py/);
    assert.equal(payload.fields.description.type, "doc");
    assert.equal(payload.fields.description.version, 1);

    const serialized = JSON.stringify(payload.fields.description);
    assert.equal(serialized.includes("ghp_abcdefghijklmnopqrstuvwxyz1234567890"), false);
    assert.match(serialized, /<redacted>/);
    assert.match(serialized, /CWE-798/);
    assert.match(serialized, /Move token to environment variables/);
  });

  it("buildIssueBriefAdf summarizes matched target, risk level, 3-hop impacts, and tests", () => {
    const adf = buildIssueBriefAdf({
      matched_target: "backend/auth.py",
      blast_radius: {
        target: { label: "auth.py", file: "backend/auth.py" },
        risk_level: "high",
        risk_score: 7,
        total_impacted: 4,
        hops: [
          {
            hop: 1,
            label: "Direct Impacts (Hop 1)",
            nodes: [{ label: "routes.py", file: "backend/routes.py" }],
          },
          {
            hop: 2,
            label: "Secondary Dependents (Hop 2)",
            nodes: [{ label: "app.py", file: "backend/app.py" }],
          },
          {
            hop: 3,
            label: "Deep Transitive (Hop 3)",
            nodes: [{ label: "worker.py", file: "backend/worker.py" }],
          },
        ],
        suggested_tests: ["backend/tests/test_auth.py"],
      },
    });

    assert.equal(adf.type, "doc");
    assert.equal(adf.version, 1);
    const text = extractTextFromAdf(adf);
    assert.match(text, /backend\/auth\.py/);
    assert.match(text, /HIGH/i);
    assert.match(text, /routes\.py/);
    assert.match(text, /app\.py/);
    assert.match(text, /worker\.py/);
    assert.match(text, /test_auth\.py/);
  });
});

describe("jiraGraph.ts", () => {
  it("normalizeJqlIssues extracts key, summary, status, parent_key, and directional links", () => {
    const rawIssues = [
      {
        key: "PROJ-1",
        fields: {
          summary: "Harden auth.py token verification",
          status: { name: "In Progress" },
          issuetype: { name: "Story" },
          parent: null,
          issuelinks: [
            {
              type: { name: "Blocks", outward: "blocks", inward: "is blocked by" },
              outwardIssue: { key: "PROJ-2" },
            },
            {
              type: { name: "Relates", outward: "relates to", inward: "relates to" },
              outwardIssue: { key: "PROJ-3" },
            },
          ],
        },
      },
      {
        key: "PROJ-2",
        fields: {
          summary: "Update login in routes.py",
          status: { name: "To Do" },
          issuetype: { name: "Sub-task" },
          parent: { key: "PROJ-1" },
          issuelinks: [
            {
              type: { name: "Blocks", outward: "blocks", inward: "is blocked by" },
              inwardIssue: { key: "PROJ-1" },
            },
          ],
        },
      },
    ];

    const normalized = normalizeJqlIssues(rawIssues);
    assert.equal(normalized.length, 2);
    assert.deepEqual(normalized[0], {
      key: "PROJ-1",
      summary: "Harden auth.py token verification",
      status: "In Progress",
      issue_type: "Story",
      parent_key: null,
      links: [
        { type: "blocks", target_key: "PROJ-2" },
        { type: "relates_to", target_key: "PROJ-3" },
      ],
    });
    assert.deepEqual(normalized[1], {
      key: "PROJ-2",
      summary: "Update login in routes.py",
      status: "To Do",
      issue_type: "Sub-task",
      parent_key: "PROJ-1",
      links: [{ type: "is_blocked_by", target_key: "PROJ-1" }],
    });
  });

  it("fetchProjectIssuesJql posts to /rest/api/3/search/jql with required fields", async () => {
    let capturedUrl = "";
    let capturedMethod = "";
    let capturedBody: Record<string, unknown> = {};

    const issues = await fetchProjectIssuesJql(async (url, init) => {
      capturedUrl = url.value;
      capturedMethod = init?.method ?? "";
      capturedBody = JSON.parse(init?.body ?? "{}");
      return {
        ok: true,
        status: 200,
        json: async () => ({
          issues: [
            {
              key: "PROJ-9",
              fields: {
                summary: "Audit auth.py",
                status: { name: "Open" },
                issuetype: { name: "Task" },
                parent: null,
                issuelinks: [],
              },
            },
          ],
        }),
        text: async () => "",
      };
    }, "PROJ");

    assert.equal(capturedUrl, "/rest/api/3/search/jql");
    assert.equal(capturedMethod, "POST");
    assert.deepEqual(capturedBody.fields, [
      "summary",
      "status",
      "issuetype",
      "parent",
      "issuelinks",
      "description",
    ]);
    assert.equal(issues.length, 1);
    assert.equal(issues[0].key, "PROJ-9");
  });
});

describe("issueMatcher.ts", () => {
  it("extracts plain text from ADF and finds file/symbol hints for /api/forge/issue/impact", () => {
    const adfDesc = {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Update " },
            { type: "text", text: "verify_token", marks: [{ type: "code" }] },
            { type: "text", text: " inside backend/auth.py before release." },
          ],
        },
      ],
    };

    const text = extractTextFromAdf(adfDesc);
    assert.match(text, /verify_token/);
    assert.match(text, /backend\/auth\.py/);

    const hints = extractCodeMentions("Refactor auth.py", text);
    assert.ok(hints.fileHints.includes("auth.py"));
    assert.ok(hints.fileHints.includes("backend/auth.py"));
    assert.ok(hints.symbolHints.includes("verify_token"));

    const req = buildIssueImpactRequest({
      repoUrl: "https://github.com/org/sample",
      summary: "Refactor auth.py",
      description: adfDesc,
      targetFile: null,
    });
    assert.equal(req.repo_url, "https://github.com/org/sample");
    assert.equal(req.issue_summary, "Refactor auth.py");
    assert.match(req.issue_description, /backend\/auth\.py/);
  });
});
