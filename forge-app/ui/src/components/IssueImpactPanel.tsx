import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FlaskConical,
  MessageSquarePlus,
  PlusSquare,
  RefreshCw,
  ShieldAlert,
  Waypoints,
} from "lucide-react";
import {
  createSecuritySubtask,
  getIssueImpact,
  isWakingUpResponse,
  postIssueImpactComment,
  type BlastRadiusHop,
  type ForgeViewContext,
  type IssueImpactResponse,
  type SecurityFinding,
} from "../bridge";
import { ColdStartBanner } from "./ColdStartBanner";

export interface IssueImpactPanelProps {
  ctx: ForgeViewContext;
}

function riskBadgeStyle(level?: string): string {
  switch ((level || "").toLowerCase()) {
    case "critical":
      return "bg-red-100 text-red-800 border-red-300";
    case "high":
      return "bg-orange-100 text-orange-800 border-orange-300";
    case "medium":
      return "bg-amber-100 text-amber-800 border-amber-300";
    default:
      return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
}

export const IssueImpactPanel: React.FC<IssueImpactPanelProps> = ({ ctx }) => {
  const [impact, setImpact] = useState<IssueImpactResponse | null>(null);
  const [selectedFile, setSelectedFile] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [wakingState, setWakingState] = useState<{ wakingUp: boolean; message?: string }>({
    wakingUp: false,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const loadImpact = useCallback(
    async (targetFile?: string | null) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await getIssueImpact({
          issueKey: ctx.issueKey,
          projectKey: ctx.projectKey,
          targetFile: targetFile ?? null,
        });
        if (isWakingUpResponse(res)) {
          setWakingState({ wakingUp: true, message: res.error });
          return;
        }
        setWakingState({ wakingUp: false });
        if (res.error) {
          setErrorMsg(res.error);
          return;
        }
        setImpact(res);
        if (targetFile) {
          setSelectedFile(targetFile);
        } else if (res.blast_radius?.target?.file) {
          setSelectedFile(res.blast_radius.target.file);
        } else if (res.candidate_files?.length) {
          setSelectedFile("");
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to compute issue impact.");
      } finally {
        setLoading(false);
      }
    },
    [ctx.issueKey, ctx.projectKey],
  );

  useEffect(() => {
    void loadImpact(null);
  }, [loadImpact]);

  const handleSelectCandidate = (file: string) => {
    setSelectedFile(file);
    void loadImpact(file || null);
  };

  const handlePostComment = async () => {
    if (!impact) return;
    setBusyAction("comment");
    setToast(null);
    try {
      const res = await postIssueImpactComment({
        issueKey: ctx.issueKey || impact.issueKey,
        impact,
      });
      if (res.ok) {
        setToast({
          kind: "ok",
          text: `Posted 3-Hop Blast Radius brief comment on ${res.issueKey || ctx.issueKey} (id: ${res.id}).`,
        });
      } else {
        setToast({ kind: "err", text: res.error || "Failed to post Jira comment." });
      }
    } catch (err) {
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to post Jira comment.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateSubtask = async (finding?: SecurityFinding) => {
    const parentKey = ctx.issueKey || impact?.issueKey || "";
    if (!parentKey) {
      setToast({ kind: "err", text: "No Jira issue key available to attach a sub-task." });
      return;
    }
    const targetFinding: SecurityFinding = finding ??
      impact?.security_flags?.[0] ?? {
        severity: impact?.blast_radius?.risk_level || "medium",
        type: "SECURITY",
        file:
          impact?.blast_radius?.target?.file ||
          selectedFile ||
          impact?.candidate_files?.[0] ||
          "unknown",
        line: 1,
        title: "Remediate downstream blast-radius / test coverage gap",
        detail: `Blast radius risk level ${String(impact?.blast_radius?.risk_level || "medium").toUpperCase()} (${impact?.blast_radius?.total_impacted ?? 0} impacted modules).`,
        suggestion: "Add regression tests and review impacted API boundaries before merging.",
      };

    setBusyAction(finding ? `subtask:${finding.file}:${finding.line}` : "subtask-top");
    setToast(null);
    try {
      const res = await createSecuritySubtask({
        parentKey,
        finding: targetFinding,
      });
      if (res.ok) {
        setToast({
          kind: "ok",
          text: `Created remediation sub-task ${res.key || res.id} under ${parentKey}.`,
        });
      } else {
        setToast({ kind: "err", text: res.error || "Failed to create Jira sub-task." });
      }
    } catch (err) {
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to create Jira sub-task.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const br = impact?.blast_radius;
  const hops: BlastRadiusHop[] =
    br?.hops && br.hops.length > 0
      ? br.hops
      : [
          { hop: 1, label: "Direct Impacts (Hop 1)", nodes: br?.direct_impacts ?? [] },
          { hop: 2, label: "Secondary Dependents (Hop 2)", nodes: br?.transitive_impacts ?? [] },
          { hop: 3, label: "API Boundaries (Hop 3)", nodes: br?.api_boundaries ?? [] },
        ];

  return (
    <div className="space-y-3 p-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Waypoints className="h-4 w-4 text-atlassian-blue" />
            <h2 className="text-sm font-bold text-atlassian-ink">
              RepoScope 3-Hop Blast Radius
            </h2>
            {ctx.issueKey && (
              <span className="rounded bg-atlassian-blueSoft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-atlassian-blue">
                {ctx.issueKey}
              </span>
            )}
          </div>
          {impact?.repoUrl && (
            <div className="mt-0.5 truncate font-mono text-[11px] text-atlassian-muted">
              {impact.repoUrl}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void loadImpact(selectedFile || null)}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded border border-atlassian-border bg-white px-2.5 py-1 text-xs font-medium text-atlassian-ink hover:bg-atlassian-bg disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Recompute
        </button>
      </div>

      <ColdStartBanner
        wakingUp={wakingState.wakingUp}
        message={wakingState.message}
        onRetry={() => void loadImpact(selectedFile || null)}
      />

      {errorMsg && (
        <div className="rounded-md border border-red-300 bg-atlassian-redSoft px-3 py-2 text-xs text-atlassian-red">
          {errorMsg}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
            toast.kind === "ok"
              ? "border-emerald-300 bg-atlassian-greenSoft text-atlassian-green"
              : "border-red-300 bg-atlassian-redSoft text-atlassian-red"
          }`}
        >
          {toast.kind === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Target Match & Candidate File Selector */}
      {impact && (
        <div className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs">
              <FileCode2 className="h-3.5 w-3.5 text-atlassian-blue" />
              <span className="font-medium text-atlassian-subtle">Matched Target:</span>
              {impact.matched_target ? (
                <code className="rounded bg-atlassian-bg px-1.5 py-0.5 font-mono text-[11px] font-semibold text-atlassian-ink">
                  {br?.target?.file || impact.matched_target}
                </code>
              ) : (
                <span className="text-atlassian-amber">
                  No file auto-matched from issue text — pick a candidate below
                </span>
              )}
            </div>

            {br && (
              <div className="flex items-center gap-2">
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${riskBadgeStyle(
                    br.risk_level,
                  )}`}
                >
                  {br.risk_level} risk · {br.risk_score}/10
                </span>
                <span className="font-mono text-[11px] text-atlassian-muted tabular-nums">
                  {br.total_impacted} impacted
                </span>
              </div>
            )}
          </div>

          {impact.candidate_files?.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <label
                htmlFor="candidate-file-select"
                className="text-[11px] font-medium text-atlassian-muted"
              >
                Inspect file:
              </label>
              <select
                id="candidate-file-select"
                value={selectedFile}
                onChange={(e) => handleSelectCandidate(e.target.value)}
                className="min-w-[200px] flex-1 rounded border border-atlassian-border bg-atlassian-bg px-2 py-1 font-mono text-xs text-atlassian-ink focus:border-atlassian-blue focus:bg-white focus:outline-none"
              >
                <option value="">Auto-matched from issue summary/description</option>
                {impact.candidate_files.map((cf) => (
                  <option key={cf} value={cf}>
                    {cf}
                  </option>
                ))}
              </select>
            </div>
          )}

          {impact.narrative && (
            <p className="mt-2 rounded bg-atlassian-bg px-2.5 py-1.5 text-xs text-atlassian-subtle">
              {impact.narrative}
            </p>
          )}
        </div>
      )}

      {/* Action Buttons */}
      {impact && br && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handlePostComment()}
            className="inline-flex items-center gap-1.5 rounded-md bg-atlassian-blue px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-atlassian-blueHover disabled:opacity-60"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            {busyAction === "comment" ? "Posting..." : "Post Impact Brief Comment"}
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleCreateSubtask()}
            className="inline-flex items-center gap-1.5 rounded-md border border-atlassian-border bg-white px-3 py-1.5 text-xs font-semibold text-atlassian-ink transition hover:bg-atlassian-bg disabled:opacity-60"
          >
            <PlusSquare className="h-3.5 w-3.5 text-atlassian-red" />
            {busyAction === "subtask-top" ? "Creating..." : "Create Security Sub-task"}
          </button>
        </div>
      )}

      {/* 3-Hop Blast Radius */}
      {br && (
        <section className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wide text-atlassian-muted">
            3-Hop Reverse-BFS Blast Radius
          </h3>
          <div className="mt-2.5 space-y-2.5">
            {hops.map((hop) => (
              <div
                key={hop.hop}
                className="rounded border border-atlassian-border bg-atlassian-bg/50 p-2.5"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-atlassian-ink">
                  <span>
                    Hop {hop.hop}:{" "}
                    {hop.label ||
                      (hop.hop === 1
                        ? "Direct Dependents"
                        : hop.hop === 2
                          ? "Transitive Dependents"
                          : "Boundary Dependents")}
                  </span>
                  <span className="font-mono text-[11px] text-atlassian-muted tabular-nums">
                    {hop.nodes.length}
                  </span>
                </div>
                {hop.nodes.length === 0 ? (
                  <div className="mt-1 text-[11px] text-atlassian-muted">No nodes at this hop.</div>
                ) : (
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {hop.nodes.slice(0, 12).map((n) => (
                      <li
                        key={n.id}
                        className="rounded border border-atlassian-border bg-white px-2 py-0.5 font-mono text-[11px] text-atlassian-ink"
                        title={n.file || n.id}
                      >
                        {n.file || n.label || n.id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            {br.api_boundaries && br.api_boundaries.length > 0 && (
              <div className="rounded border border-purple-200 bg-atlassian-purpleSoft/50 p-2.5">
                <div className="text-xs font-semibold text-atlassian-purple">
                  Exposed API / Route Boundaries ({br.api_boundaries.length})
                </div>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {br.api_boundaries.map((b) => (
                    <li
                      key={b.id}
                      className="rounded border border-purple-200 bg-white px-2 py-0.5 font-mono text-[11px] text-atlassian-ink"
                    >
                      {b.file || b.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Impacted Tests & Test Gaps */}
      {br && (
        <section className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="flex items-center gap-1.5">
            <FlaskConical className="h-3.5 w-3.5 text-atlassian-green" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-atlassian-muted">
              Impacted Tests & Coverage Gaps
            </h3>
          </div>
          <div className="mt-2 space-y-2 text-xs">
            <div>
              <div className="font-semibold text-atlassian-ink">Suggested Tests</div>
              {br.suggested_tests && br.suggested_tests.length > 0 ? (
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {br.suggested_tests.map((t) => (
                    <li
                      key={t}
                      className="rounded bg-atlassian-greenSoft px-2 py-0.5 font-mono text-[11px] text-atlassian-green"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-0.5 text-[11px] text-atlassian-muted">
                  No direct test suites detected in graph.
                </p>
              )}
            </div>

            {br.test_gaps && br.test_gaps.length > 0 && (
              <div>
                <div className="font-semibold text-atlassian-amber">
                  Untested Downstream Modules ({br.test_gaps.length})
                </div>
                <ul className="mt-1 space-y-1">
                  {br.test_gaps.slice(0, 5).map((gap) => (
                    <li
                      key={gap.id}
                      className="rounded bg-atlassian-amberSoft/70 px-2 py-1 text-[11px] text-atlassian-ink"
                    >
                      <code className="font-mono font-semibold">{gap.file || gap.label}</code>
                      {gap.detail ? ` — ${gap.detail}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Relevant Security Findings */}
      {impact && (
        <section className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-atlassian-red" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-atlassian-muted">
                Relevant Security Findings ({impact.security_flags?.length ?? 0})
              </h3>
            </div>
          </div>

          {!impact.security_flags || impact.security_flags.length === 0 ? (
            <p className="mt-2 text-xs text-atlassian-muted">
              No security or taint findings detected on the impacted file set.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {impact.security_flags.slice(0, 8).map((finding, idx) => (
                <div
                  key={`${finding.file}:${finding.line}:${idx}`}
                  className="rounded border border-atlassian-border bg-atlassian-bg/50 p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${riskBadgeStyle(
                          finding.severity,
                        )}`}
                      >
                        {finding.severity}
                      </span>
                      {finding.cwe && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-atlassian-ink">
                          {finding.cwe}
                        </span>
                      )}
                      <span className="font-mono text-[11px] font-semibold text-atlassian-ink">
                        {finding.file}:{finding.line}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleCreateSubtask(finding)}
                      className="inline-flex items-center gap-1 rounded border border-atlassian-blue bg-white px-2 py-0.5 text-[11px] font-semibold text-atlassian-blue hover:bg-atlassian-blueSoft disabled:opacity-60"
                    >
                      <PlusSquare className="h-3 w-3" />
                      Create Sub-task
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-atlassian-subtle">{finding.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
