/**
 * ImpactPanel.tsx
 * Agentic "What-If" Impact Analysis — ask what breaks if you change a
 * function/class; get blast radius, risk score, and graph highlighting.
 */
import { useEffect, useRef, useState } from "react";
import {
  analyzeImpact, generatePRImpact,
  type Impact, type ImpactNode, type PRImpact,
} from "../api/features";
import { toast } from "./Toasts";
import { SkeletonCard } from "./Skeleton";
import { Zap, X, ChevronDown, GitPullRequest, Copy, Check, ClipboardCopy, Download, AlertTriangle, FileCode, Globe } from "lucide-react";

export interface ImpactRequest {
  target: string;
  ts: number;
}

interface Props {
  /** owner/repo of the loaded repository — enables the PR Bot section. */
  repo?: string | null;
  onHighlightImpact?: (
    targetId: string | null,
    directIds: string[],
    transitiveIds: string[]
  ) => void;
  request?: ImpactRequest | null;
}

// Risk badge styles per level
const RISK_BADGE: Record<Impact["risk_level"], string> = {
  low:      "text-accent-emerald border-accent-emerald/30 bg-accent-emerald/10",
  medium:   "text-accent-amber   border-accent-amber/30   bg-accent-amber/10",
  high:     "text-orange-700     border-orange-400/40    bg-orange-100",
  critical: "text-accent-rose    border-accent-rose/40    bg-accent-rose/15 risk-pulse",
};

export default function ImpactPanel({ repo, onHighlightImpact, request }: Props) {
  const [target, setTarget]   = useState("");
  const [impact, setImpact]   = useState<Impact | null>(null);
  const [loading, setLoading] = useState(false);
  const requestIdRef           = useRef(0);
  const [error, setError]     = useState<string | null>(null);
  const [depth, setDepth]     = useState(3);

  // ── PR Bot state ──
  const [prNumber, setPrNumber]     = useState("");
  const [prBusy, setPrBusy]         = useState(false);
  const [prResult, setPrResult]     = useState<PRImpact | null>(null);
  const [prError, setPrError]       = useState<string | null>(null);
  const [prCopied, setPrCopied]     = useState(false);

  const analyze = async (override?: string) => {
    const t = (override ?? target).trim();
    if (!t || loading) return;
    if (t.length > 100) {
      setError('Impact target must be 100 characters or fewer');
      return;
    }
    const reqId = ++requestIdRef.current;
    setTarget(t);
    setLoading(true);
    setError(null);
    try {
      const data = await analyzeImpact(t, depth);
      if (reqId !== requestIdRef.current) return;  // stale
      setImpact(data);
      onHighlightImpact?.(
        data.target.id,
        data.direct_impacts.map((d: ImpactNode) => d.id),
        data.transitive_impacts.map((tr: ImpactNode) => tr.id)
      );
      toast.success(`Analysis complete — ${data.total_impacted} impacted`);
    } catch (e: unknown) {
      if (reqId !== requestIdRef.current) return;  // stale
      const msg = e instanceof Error ? e.message : "Analysis failed";
      setError(msg);
      setImpact(null);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setImpact(null);
    setError(null);
    onHighlightImpact?.(null, [], []);
  };

  const prSectionRef = useRef<HTMLDivElement>(null);

  // ── PR Bot: compute the PR's blast radius and preview the GitHub comment ──
  const runPRImpact = async (overrideNum?: number) => {
    const n = overrideNum ?? Number.parseInt(prNumber, 10);
    const targetRepo = repo || "adityapatel5912/RepoScope";
    if (!Number.isFinite(n) || n <= 0 || prBusy) {
      if (!Number.isFinite(n) || n <= 0) setPrError("Enter a valid PR number");
      return;
    }
    setPrBusy(true);
    setPrError(null);
    try {
      const data = await generatePRImpact(`https://github.com/${targetRepo}`, n);
      setPrResult(data);
      toast.success(`PR #${n} report ready — risk ${data.risk_score}/10`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "PR analysis failed";
      setPrError(msg);
      setPrResult(null);
      toast.error(msg);
    } finally {
      setPrBusy(false);
    }
  };

  const copyPrComment = () => {
    if (!prResult) return;
    navigator.clipboard.writeText(prResult.comment).then(() => {
      setPrCopied(true);
      setTimeout(() => setPrCopied(false), 2000);
    });
  };

  const downloadSarif = () => {
    if (!prResult) return;
    const sarifData = prResult.sarif_doc || {
      $schema: "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json",
      version: "2.1.0",
      runs: [],
    };
    const blob = new Blob([JSON.stringify(sarifData, null, 2)], { type: "application/sarif+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reposcope-pr-${prResult.pr_number}.sarif`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("SARIF 2.1.0 report exported");
  };

  useEffect(() => {
    const handleSelectPR = (e: Event) => {
      const customEvent = e as CustomEvent<{ prNumber?: number; autoRun?: boolean }>;
      prSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (customEvent.detail?.prNumber) {
        const num = customEvent.detail.prNumber;
        setPrNumber(String(num));
        if (customEvent.detail.autoRun) {
          void runPRImpact(num);
        }
      }
    };
    window.addEventListener("reposcope:select-pr", handleSelectPR);
    return () => window.removeEventListener("reposcope:select-pr", handleSelectPR);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  // External request (e.g. "Analyze impact" in the node drawer)
  useEffect(() => {
    if (request?.target) analyze(request.target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.ts]);

  return (
    <div className="card p-4 flex flex-col gap-3">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <h3 className="label-caps flex items-center gap-1.5">
          <Zap size={12} className="text-accent-amber" />
          What-If Impact
        </h3>
        {impact && (
          <button
            onClick={clear}
            title="Clear analysis"
            aria-label="Clear analysis"
            className="w-6 h-6 flex items-center justify-center rounded-md
              text-text-muted hover:text-text-primary hover:bg-bg-panel-hover
              transition-all duration-150"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* ── Input row ── */}
      <div className="flex gap-2 items-center">
        <input
          id="impact-target-input" maxLength={100}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && analyze()}
          placeholder="e.g., process_payment"
          disabled={loading}
          aria-label="Impact target"
          className="
            flex-1 min-w-0 px-3 py-2 rounded-lg text-xs font-mono
            bg-bg-panel-alt border border-border-subtle
            text-text-primary placeholder:text-text-muted placeholder:font-sans
            focus:outline-none focus:border-accent-amber/50 focus:ring-1 focus:ring-accent-amber/20
            disabled:opacity-50 transition-all duration-200
          "
        />
        <button
          onClick={() => analyze()}
          disabled={loading || !target.trim()}
          className="
            flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold
            bg-accent-amber/10 border border-accent-amber/25 text-accent-amber
            hover:bg-accent-amber/20 disabled:opacity-40 disabled:cursor-not-allowed
            transition-all duration-200 whitespace-nowrap shrink-0
          "
        >
          {loading ? <span className="btn-spinner" /> : null}
          {loading ? "Scanning" : "Analyze"}
        </button>
      </div>

      {/* ── Depth slider ── */}
      <div className="flex items-center gap-2 mt-2.5 text-2xs text-text-muted">
        <label htmlFor="impact-depth">Depth: <span className="text-accent-amber font-mono">{depth}</span></label>
        <input
          id="impact-depth"
          type="range"
          min={1}
          max={5}
          value={depth}
          onChange={(e) => setDepth(Number(e.target.value))}
          className="flex-1 accent-[#F0503C] h-1"
        />
      </div>

      {/* ── PR Bot — impact report as a GitHub comment ── */}
      <div ref={prSectionRef} className="mt-3 pt-3 border-t border-border-subtle flex flex-col gap-2">
          <h4 className="m-0 flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-accent-violet">
            <GitPullRequest size={11} />
            PR Bot
          </h4>
          <div className="flex gap-2 items-center min-w-0">
            <input
              value={prNumber}
              onChange={(e) => { setPrNumber(e.target.value.replace(/\D/g, "")); setPrError(null); }}
              onKeyDown={(e) => e.key === "Enter" && void runPRImpact()}
              placeholder="PR #"
              inputMode="numeric"
              aria-label="Pull request number"
              className="w-16 shrink-0 min-w-0 px-2.5 py-2 rounded-lg text-xs font-mono
                bg-bg-panel-alt border border-border-subtle
                text-text-primary placeholder:text-text-muted placeholder:font-sans
                focus:outline-none focus:border-accent-violet/50 focus:ring-1 focus:ring-accent-violet/20
                disabled:opacity-50 transition-all duration-200"
            />
            <button
              onClick={() => void runPRImpact()}
              disabled={prBusy || !prNumber.trim()}
              title="Generate PR Comment Preview"
              className="
                flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold
                bg-accent-violet/10 border border-accent-violet/25 text-accent-violet
                hover:bg-accent-violet/20 disabled:opacity-40 disabled:cursor-not-allowed
                transition-all duration-200
              "
            >
              {prBusy ? <span className="btn-spinner shrink-0" /> : <ClipboardCopy size={12} className="shrink-0" />}
              <span className="truncate">{prBusy ? "Analyzing PR…" : "Preview Comment"}</span>
            </button>
          </div>

          {prError && (
            <div className="px-3 py-2 rounded-lg text-xs bg-accent-rose/10 border border-accent-rose/25 text-accent-rose">
              {prError}
            </div>
          )}

          {prBusy && !prResult && <SkeletonCard lines={3} />}

          {prResult && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`
                  inline-block px-2.5 py-1 rounded-lg border text-2xs font-bold uppercase tracking-[0.08em]
                  ${RISK_BADGE[prResult.risk_level]}
                `}>
                  PR #{prResult.pr_number} · {prResult.risk_level} · {prResult.risk_score}/10
                </span>
                <span className="text-2xs text-text-muted font-mono">
                  {prResult.affected_files.length} files · {prResult.impacted_total} impacted
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {prResult.affected_files.slice(0, 8).map((f) => (
                  <span key={f.file} className="px-1.5 py-0.5 rounded bg-bg-panel-alt border border-border-hairline font-mono text-[10px] text-text-muted">
                    {f.file.split("/").pop()}
                  </span>
                ))}
                {prResult.affected_files.length > 8 && (
                  <span className="px-1.5 py-0.5 text-[10px] text-text-muted">+{prResult.affected_files.length - 8} more</span>
                )}
              </div>
              <textarea
                readOnly
                value={prResult.comment}
                aria-label="GitHub comment preview"
                onFocus={(e) => e.currentTarget.select()}
                className="input !py-2 font-mono !text-[10px] leading-snug h-36 !resize-none whitespace-pre-wrap"
              />

              {/* Symbol Contract Breaks */}
              {((prResult.architecture_impact?.findings || prResult.symbol_findings || []).length > 0) && (
                <div className="flex flex-col gap-1.5 p-2 rounded-lg bg-bg-panel-alt/70 border border-border-hairline">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-accent-rose flex items-center gap-1">
                    <AlertTriangle size={11} />
                    Contract Breaking Changes ({(prResult.architecture_impact?.findings || prResult.symbol_findings || []).length})
                  </span>
                  <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                    {(prResult.architecture_impact?.findings || prResult.symbol_findings || []).map((finding, idx) => (
                      <div key={idx} className="p-1.5 rounded bg-bg-panel border border-border-subtle text-[11px] flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-1">
                          <code className="text-accent-rose font-mono font-bold text-[10px]">{finding.symbol || finding.title}</code>
                          <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider bg-accent-rose/15 text-accent-rose border border-accent-rose/30">
                            {finding.severity || "BREAKING"}
                          </span>
                        </div>
                        <p className="text-[10px] text-text-muted m-0">{finding.detail || finding.message}</p>
                        <div className="flex items-center gap-1 text-[9px] text-text-muted font-mono">
                          <FileCode size={10} className="text-accent-cyan" />
                          <span>{finding.file}:{finding.line}</span>
                        </div>
                        {finding.consumers && finding.consumers.length > 0 && (
                          <div className="mt-0.5 pt-1 border-t border-border-hairline flex flex-wrap gap-1 items-center">
                            <span className="text-[9px] text-accent-amber font-semibold">Consumers:</span>
                            {finding.consumers.map((c) => (
                              <span key={c} className="px-1 py-0.5 rounded bg-accent-amber/10 text-accent-amber text-[9px] font-mono">
                                {c.split("/").pop()}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Test Gaps Alert */}
              {prResult.test_gaps && prResult.test_gaps.length > 0 && (
                <div className="p-2 rounded-lg bg-accent-amber/10 border border-accent-amber/30 text-[10px] flex flex-col gap-1">
                  <div className="flex items-center gap-1 text-accent-amber font-bold">
                    <AlertTriangle size={11} />
                    <span>Coverage Gaps: {prResult.test_gaps.length} symbols/files lack tests</span>
                  </div>
                  <ul className="list-disc pl-4 m-0 text-text-muted space-y-0.5 max-h-24 overflow-y-auto">
                    {prResult.test_gaps.slice(0, 5).map((gap, i) => (
                      <li key={i}>
                        <span className="font-mono text-text-primary">{gap.symbol ? `${gap.symbol} in ` : ''}{gap.file.split('/').pop()}</span>
                        {" "}— 0 incoming test edges
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button onClick={copyPrComment} className="btn-primary flex-1 !py-1.5 !px-3 !text-xs justify-center">
                  {prCopied ? <Check size={12} /> : <Copy size={12} />}
                  {prCopied ? "Copied" : "Copy comment"}
                </button>
                <button
                  onClick={downloadSarif}
                  className="btn-secondary !py-1.5 !px-3 !text-xs flex items-center gap-1 justify-center"
                  title="Export OASIS SARIF 2.1.0 for GitHub code-scanning"
                >
                  <Download size={12} />
                  <span>Export SARIF</span>
                </button>
              </div>
              <p className="text-2xs text-text-muted leading-relaxed m-0">
                Paste into the PR — mermaid renders live. The <code>pr-impact.yml</code> workflow posts this automatically; export the highlighted graph as PNG to attach.
              </p>
            </div>
          )}
        </div>

      {/* ── Error ── */}
      {error && (
        <div className="
          mt-2.5 px-3 py-2 rounded-lg text-xs
          bg-accent-rose/10 border border-accent-rose/25 text-accent-rose
        ">
          {error}
        </div>
      )}

      {/* ── Loading skeleton ── */}
      {loading && !impact && (
        <div className="mt-2.5">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={3} />
        </div>
      )}

      {/* ── Result ── */}
      {impact && (
        <div className="mt-3">
          {/* Risk badge */}
          <div className="flex items-center justify-between mb-2">
            <span className={`
              inline-block px-2.5 py-1 rounded-lg border text-2xs font-bold
              uppercase tracking-[0.08em]
              ${RISK_BADGE[impact.risk_level]}
            `}>
              {impact.risk_level} · {impact.risk_score}/10
            </span>
            <span className="text-2xs text-text-muted font-mono">
              {impact.total_impacted} impacted
            </span>
          </div>

          {/* Narrative */}
          <p className="text-xs text-text-muted leading-relaxed m-0 mb-2.5">
            {impact.narrative}
          </p>

          {/* Mathematical Score Breakdown */}
          {impact.score_breakdown && (
            <div className="mb-2.5 p-2 rounded-lg bg-bg-panel-alt/60 border border-border-hairline flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary flex items-center justify-between">
                <span>Score Breakdown</span>
                <span className="font-mono text-accent-amber font-bold">{impact.score_breakdown.raw_score} pts</span>
              </span>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="p-1.5 rounded bg-bg-panel border border-border-subtle flex justify-between items-center">
                  <span className="text-text-muted">Direct (×3)</span>
                  <span className="font-mono font-bold text-accent-rose">{impact.score_breakdown.direct_callers}</span>
                </div>
                <div className="p-1.5 rounded bg-bg-panel border border-border-subtle flex justify-between items-center">
                  <span className="text-text-muted">Transitive (×1.5)</span>
                  <span className="font-mono font-bold text-accent-amber">{impact.score_breakdown.transitive_callers}</span>
                </div>
                <div className="p-1.5 rounded bg-bg-panel border border-border-subtle flex justify-between items-center">
                  <span className="text-text-muted">APIs (×4)</span>
                  <span className="font-mono font-bold text-accent-cyan">{impact.score_breakdown.api_boundaries}</span>
                </div>
                <div className="p-1.5 rounded bg-bg-panel border border-border-subtle flex justify-between items-center">
                  <span className="text-text-muted">Test Gaps (×2)</span>
                  <span className="font-mono font-bold text-accent-rose">{impact.score_breakdown.test_gaps}</span>
                </div>
              </div>
            </div>
          )}

          {/* 3-Hop Simulation Tree */}
          <div className="flex flex-col gap-1.5 mb-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              3-Hop Blast Radius Tree
            </span>
            {(impact.hops || [
              { hop: 1, label: "Direct Impacts (Hop 1)", nodes: impact.direct_impacts },
              { hop: 2, label: "Secondary Dependents (Hop 2)", nodes: impact.transitive_impacts.slice(0, Math.ceil(impact.transitive_impacts.length / 2)) },
              { hop: 3, label: "Deep Transitive (Hop 3)", nodes: impact.transitive_impacts.slice(Math.ceil(impact.transitive_impacts.length / 2)) },
            ]).map((hop) => (
              <details key={hop.hop} open={hop.hop <= 2} className="group border border-border-hairline rounded-lg p-1.5 bg-bg-panel-alt/30">
                <summary className="flex items-center justify-between cursor-pointer select-none text-[11px] font-semibold py-0.5">
                  <span className="flex items-center gap-1.5 text-text-primary">
                    <ChevronDown size={12} className="transition-transform group-open:rotate-180 text-text-muted" />
                    <span>{hop.label}</span>
                  </span>
                  <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                    hop.hop === 1 ? "bg-accent-rose/15 text-accent-rose" :
                    hop.hop === 2 ? "bg-accent-amber/15 text-accent-amber" :
                    "bg-accent-cyan/15 text-accent-cyan"
                  }`}>
                    {hop.nodes.length}
                  </span>
                </summary>
                {hop.nodes.length > 0 ? (
                  <ul className="list-none p-0 m-1 max-h-36 overflow-y-auto space-y-1">
                    {hop.nodes.map((n) => (
                      <li
                        key={n.id}
                        onClick={() => onHighlightImpact?.(impact.target.id, hop.hop === 1 ? [n.id] : [], hop.hop > 1 ? [n.id] : [])}
                        className="py-1 px-1.5 rounded hover:bg-bg-panel-hover cursor-pointer text-2xs leading-snug text-text-muted truncate min-w-0 transition-colors flex items-center justify-between gap-1 group/item"
                        title={`Click to focus node: ${n.file || n.id}`}
                      >
                        <span className="truncate">
                          <code className="text-accent-cyan font-mono text-[10px]">{n.file ? n.file.split("/").pop() : n.id}</code>
                          {" "}· {n.label}
                        </span>
                        <span className="text-[9px] text-text-muted opacity-0 group-hover/item:opacity-100 font-mono">focus</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[10px] text-text-muted m-1 italic">No nodes reached at this hop depth.</p>
                )}
              </details>
            ))}
          </div>

          {/* API Boundaries Exposed */}
          {impact.api_boundaries && impact.api_boundaries.length > 0 && (
            <div className="mb-2 p-2 rounded-lg bg-accent-cyan/10 border border-accent-cyan/30 text-[10px] flex flex-col gap-1">
              <span className="font-bold text-accent-cyan flex items-center gap-1">
                <Globe size={11} />
                API Boundaries Exposed ({impact.api_boundaries.length})
              </span>
              <ul className="list-none p-0 m-0 space-y-0.5 max-h-24 overflow-y-auto">
                {impact.api_boundaries.map((b) => (
                  <li key={b.id} className="font-mono text-text-primary text-[10px] truncate">
                    {b.label} <span className="text-text-muted font-sans">({b.file})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Downstream Test Gaps */}
          {impact.test_gaps && impact.test_gaps.length > 0 && (
            <div className="mb-2 p-2 rounded-lg bg-accent-amber/10 border border-accent-amber/30 text-[10px] flex flex-col gap-1">
              <span className="font-bold text-accent-amber flex items-center gap-1">
                <AlertTriangle size={11} />
                Downstream Test Gaps ({impact.test_gaps.length})
              </span>
              <ul className="list-disc pl-3.5 m-0 text-text-muted space-y-0.5 max-h-20 overflow-y-auto">
                {impact.test_gaps.slice(0, 4).map((g, idx) => (
                  <li key={idx} className="truncate">
                    <span className="font-mono text-text-primary">{g.label || g.file}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Propagation Evidence Paths */}
          {impact.explanation_paths && impact.explanation_paths.length > 0 && (
            <details className="mb-2 group border border-border-hairline rounded-lg p-1.5 bg-bg-panel-alt/30">
              <summary className="flex items-center gap-1 cursor-pointer select-none text-[10px] font-semibold text-text-muted uppercase tracking-wider py-0.5">
                <ChevronDown size={11} className="transition-transform group-open:rotate-180" />
                Propagation Paths ({impact.explanation_paths.length})
              </summary>
              <div className="flex flex-col gap-1 mt-1 max-h-32 overflow-y-auto text-[10px]">
                {impact.explanation_paths.slice(0, 5).map((exp, idx) => (
                  <div key={idx} className="p-1 rounded bg-bg-panel border border-border-hairline font-mono text-[9px] text-text-muted">
                    <div className="text-text-primary truncate">{exp.path.join(" → ")}</div>
                    <div className="text-accent-amber text-[8px]">{exp.reason}</div>
                  </div>
                ))}
              </div>
            </details>
          )}

          {/* Suggested tests */}
          {impact.suggested_tests.length > 0 && (
            <div className="mt-2 pt-2 border-t border-border-subtle">
              <h4 className="m-0 mb-1 text-2xs font-semibold uppercase tracking-wider text-accent-emerald">
                Tests to run
              </h4>
              <ul className="list-none p-0 m-0">
                {impact.suggested_tests.map((t) => (
                  <li key={t} className="py-0.5">
                    <code className="text-accent-emerald/80 font-mono text-2xs break-all">{t}</code>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* ── Empty hint ── */}
      {!impact && !loading && !error && (
        <p className="mt-2 text-2xs text-text-muted leading-relaxed">
          See the full blast radius before you change a line.
        </p>
      )}
    </div>
  );
}
