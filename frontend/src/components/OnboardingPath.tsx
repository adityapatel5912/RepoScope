/**
 * OnboardingPath.tsx
 * Student Mode panel — Topological Curriculum (V2.7) derived from Tarjan SCC
 * condensation and DAG ordering, with graph-graded challenges and progress tracking,
 * plus backward-compatible classic 3-level pyramid and Good First Issues.
 */
import { useEffect, useState, type ReactNode } from "react";
import {
  generateOnboarding,
  getOnboardCurriculum,
  verifyChallenge,
  type Onboarding,
  type OnboardLevel,
  type OnboardCurriculum,
  type OnboardTier,
} from "../api/features";
import { toast } from "./Toasts";
import { SkeletonCard } from "./Skeleton";
import HybridRouteBadge from "./HybridRouteBadge";
import {
  hintOnboardingChallengeHybrid,
  isFirebaseHybridConfigured,
  type HybridTelemetry,
} from "../api/firebaseHybridAI";
import {
  GraduationCap,
  RefreshCw,
  ChevronDown,
  CheckCircle2,
  Circle,
  HelpCircle,
  Wrench,
  Lock,
  Unlock,
  Layers,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

interface Props {
  /** owner/repo of the loaded repository. */
  repo: string | null;
  /** Focus or highlight a module file in the graph/mindmap canvas. */
  onSelectFile?: (path: string) => void;
}

const TIER_ACCENT: Record<number, string> = {
  1: "text-accent-cyan border-accent-cyan/30 bg-accent-cyan/10",
  2: "text-accent-amber border-accent-amber/30 bg-accent-amber/10",
  3: "text-accent-emerald border-accent-emerald/30 bg-accent-emerald/10",
  4: "text-accent-purple border-accent-purple/30 bg-accent-purple/10",
};

function progressKey(repo: string) {
  return `reposcope-onboard-progress-${repo}`;
}

function classicProgressKey(repo: string) {
  return `reposcope-onboard-classic-${repo}`;
}

function loadProgress(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}

/** Render inline `backtick` spans as wrapped monospace pills instead of raw backticks. */
function FormattedInlineText({ text }: { text: string }): ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="mx-0.5 px-1 py-0.5 rounded bg-bg-panel border border-border-hairline font-mono text-[11px] font-medium text-text-primary [overflow-wrap:anywhere]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

// ── Tier Challenge Solver ───────────────────────────────────────────────────
function TierChallengeCard({
  tier,
  tierName,
  filesSummary,
  challenge,
  solved,
  onSolved,
}: {
  tier: number;
  tierName: string;
  filesSummary: string[];
  challenge: OnboardTier["challenges"][0];
  solved: boolean;
  onSolved: () => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [hybridHint, setHybridHint] = useState<{ text: string; telemetry: HybridTelemetry } | null>(null);
  const hybridEnabled = isFirebaseHybridConfigured();

  const handleHybridHint = async () => {
    if (hintBusy) return;
    setHintBusy(true);
    try {
      const res = await hintOnboardingChallengeHybrid(challenge, tierName, filesSummary);
      setHybridHint({ text: res.text, telemetry: res.telemetry });
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Hybrid AI hint failed");
    } finally {
      setHintBusy(false);
    }
  };

  const handleVerify = async () => {
    if (selectedIdx === null || submitting) return;
    setSubmitting(true);
    try {
      const res = await verifyChallenge(tier, challenge.id, String(selectedIdx));
      const cleanMessage = res.feedback.replace(/^Correct!\s*/i, "");
      setFeedback({ correct: res.correct, message: cleanMessage });
      if (res.correct) {
        toast.success(`Tier ${tier} checkpoint passed!`);
        onSolved();
      } else {
        toast.error("Incorrect. Try again!");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Verification failed";
      setFeedback({ correct: false, message: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-lg border border-border-hairline bg-bg-panel-alt p-2.5 min-w-0 w-full flex flex-col gap-2 overflow-hidden">
      <div className="flex items-start gap-1.5 min-w-0 w-full">
        {solved ? (
          <CheckCircle2 size={13} className="text-accent-emerald shrink-0 mt-0.5" />
        ) : (
          <HelpCircle size={13} className="text-accent-cyan shrink-0 mt-0.5" />
        )}
        <span className="min-w-0 flex-1 text-xs font-semibold text-text-primary break-words [overflow-wrap:anywhere] leading-snug">
          <FormattedInlineText text={challenge.prompt} />
        </span>
      </div>

      <div className="flex flex-col gap-1.5 mt-0.5 min-w-0 w-full">
        {challenge.options.map((opt, oi) => {
          const isSelected = selectedIdx === oi;
          let btnCls = "border-border-subtle hover:bg-bg-panel-hover text-text-secondary";
          if (isSelected) {
            btnCls = "border-accent-cyan bg-accent-cyan/15 text-accent-cyan font-semibold";
          }
          return (
            <button
              key={oi}
              disabled={submitting}
              onClick={() => {
                setSelectedIdx(oi);
                setFeedback(null);
              }}
              className={`w-full min-w-0 text-left text-2xs px-2.5 py-1.5 rounded-md border transition-all duration-150 break-words [overflow-wrap:anywhere] whitespace-normal leading-snug ${btnCls}`}
            >
              <span className="font-mono mr-1.5 opacity-80">{String.fromCharCode(65 + oi)}.</span>
              <FormattedInlineText text={opt} />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-0.5">
        <button
          onClick={handleVerify}
          disabled={selectedIdx === null || submitting}
          className="btn-primary !py-1 !px-3 !text-2xs font-semibold"
        >
          {submitting ? "Verifying..." : "Verify with AST Graph"}
        </button>
        {hybridEnabled && (
          <button
            type="button"
            data-testid="onboarding-hybrid-hint-btn"
            disabled={hintBusy}
            onClick={() => void handleHybridHint()}
            className="btn-secondary !py-1 !px-2.5 !text-2xs font-semibold flex items-center gap-1"
          >
            <Sparkles size={11} className="text-accent-emerald" />
            <span>{hintBusy ? "Thinking…" : "Get Hybrid Hint"}</span>
          </button>
        )}
      </div>

      {hybridHint && (
        <div
          data-testid="onboarding-hybrid-hint"
          className="p-2 rounded text-2xs leading-relaxed border border-accent-emerald/30 bg-accent-emerald/5 text-text-secondary mt-0.5 break-words [overflow-wrap:anywhere] min-w-0"
        >
          <div><FormattedInlineText text={hybridHint.text} /></div>
          <HybridRouteBadge compact telemetry={hybridHint.telemetry} />
        </div>
      )}

      {feedback && (
        <div
          className={`p-2 rounded text-2xs leading-relaxed border mt-0.5 break-words [overflow-wrap:anywhere] min-w-0 ${
            feedback.correct
              ? "bg-accent-emerald/10 border-accent-emerald/30 text-accent-emerald"
              : "bg-accent-rose/10 border-accent-rose/30 text-accent-rose"
          }`}
        >
          <span className="font-bold mr-1">{feedback.correct ? "✓ Correct:" : "✗ Hint:"}</span>
          <FormattedInlineText text={feedback.message} />
        </div>
      )}
    </div>
  );
}

// ── Tier Card ───────────────────────────────────────────────────────────────
function TierCard({
  tier,
  unlocked,
  completed,
  solvedIds,
  onChallengeSolved,
  onComplete,
  onSelectFile,
}: {
  tier: OnboardTier;
  unlocked: boolean;
  completed: boolean;
  solvedIds: string[];
  onChallengeSolved: (challengeId: string) => void;
  onComplete: () => void;
  onSelectFile?: (path: string) => void;
}) {
  const [open, setOpen] = useState(unlocked && (tier.tier === 1 || !completed));
  const accent = TIER_ACCENT[tier.tier] ?? TIER_ACCENT[1];

  return (
    <div
      className={`rounded-xl border overflow-hidden transition-all duration-200 min-w-0 ${
        unlocked
          ? "border-border-subtle bg-bg-panel"
          : "border-border-hairline bg-bg-panel/40 opacity-75"
      }`}
    >
      <button
        onClick={() => unlocked && setOpen((v) => !v)}
        disabled={!unlocked}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-bg-panel-alt transition-colors text-left min-w-0"
      >
        <span className={`text-2xs font-bold px-2 py-0.5 rounded border shrink-0 ${accent}`}>
          {tier.badge || `L${tier.tier}`}
        </span>
        <span className="text-xs font-semibold text-text-primary flex-1 min-w-0 leading-snug break-words">
          {tier.name}
        </span>
        {completed ? (
          <CheckCircle2 size={13} className="text-accent-emerald shrink-0" />
        ) : unlocked ? (
          <Unlock size={12} className="text-accent-cyan shrink-0" />
        ) : (
          <Lock size={12} className="text-text-muted shrink-0" />
        )}
        {unlocked && (
          <ChevronDown
            size={13}
            className={`text-text-muted shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        )}
      </button>

      {open && unlocked && (
        <div className="px-3 pb-3 pt-0.5 flex flex-col gap-2.5 border-t border-border-hairline min-w-0">
          <p className="m-0 mt-2 text-2xs text-text-muted leading-relaxed break-words">{tier.description}</p>

          <div className="flex flex-col gap-1.5 min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted">
              Curated Modules ({tier.files.length})
            </span>
            {tier.files.map((f) => (
              <button
                type="button"
                key={f.path}
                onClick={() => onSelectFile?.(f.path)}
                title={`Focus ${f.path} in graph`}
                className="w-full text-left rounded-lg bg-bg-panel-alt border border-border-hairline hover:border-accent-cyan/50 hover:bg-bg-panel-hover px-2.5 py-1.5 min-w-0 transition-colors group"
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="font-mono text-[11px] text-accent-cyan truncate min-w-0 flex-1 flex items-center gap-1">
                    <span className="truncate">{f.path}</span>
                    <ArrowUpRight size={10} className="opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
                  </span>
                  {f.in_degree !== undefined && (
                    <span className="text-[10px] text-text-muted shrink-0 font-mono">
                      in:{f.in_degree} out:{f.out_degree}
                    </span>
                  )}
                </div>
                {f.why && (
                  <p className="m-0 mt-0.5 text-2xs text-text-muted leading-relaxed break-words [overflow-wrap:anywhere]">
                    {f.why}
                  </p>
                )}
              </button>
            ))}
          </div>

          {tier.challenges && tier.challenges.length > 0 && (
            <div className="flex flex-col gap-2 mt-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-accent-cyan flex items-center gap-1">
                  <Sparkles size={11} /> Graph-Graded Checkpoints
                </span>
                <span className="text-[10px] font-mono text-text-muted">
                  {solvedIds.length}/{tier.challenges.length} solved
                </span>
              </div>
              {tier.challenges.map((ch) => (
                <TierChallengeCard
                  key={ch.id}
                  tier={tier.tier}
                  tierName={tier.name}
                  filesSummary={tier.files.map(
                    (f) => `${f.path} (${f.role}, in:${f.in_degree}, out:${f.out_degree})`
                  )}
                  challenge={ch}
                  solved={solvedIds.includes(ch.id)}
                  onSolved={() => onChallengeSolved(ch.id)}
                />
              ))}
            </div>
          )}

          {!completed && (!tier.challenges || tier.challenges.length === 0) && (
            <button onClick={onComplete} className="btn-secondary !py-1.5 !text-2xs self-start">
              <Circle size={11} /> Mark Tier Complete
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Classic Quiz block ──────────────────────────────────────────────────────
function Quiz({ quiz, onPassed }: { quiz: OnboardLevel["quiz"]; onPassed: () => void }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  useEffect(() => setPicked({}), [quiz]);

  const allCorrect = quiz.length > 0 && quiz.every((q, i) => picked[i] === q.answer_index);
  useEffect(() => {
    if (allCorrect) onPassed();
  }, [allCorrect, onPassed]);

  if (quiz.length === 0) {
    return <p className="text-2xs text-text-muted m-0">No quiz for this level.</p>;
  }

  return (
    <div className="flex flex-col gap-2.5 mt-2 min-w-0">
      {quiz.map((q, qi) => {
        const choice = picked[qi];
        const answered = choice != null;
        const isCorrect = answered && choice === q.answer_index;
        return (
          <div key={qi} className="rounded-lg border border-border-hairline bg-bg-panel-alt p-2.5 min-w-0 overflow-hidden">
            <p className="m-0 mb-1.5 text-xs font-semibold text-text-primary flex items-start gap-1.5 min-w-0">
              <HelpCircle size={12} className="text-accent-cyan shrink-0 mt-0.5" />
              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                <FormattedInlineText text={q.question} />
              </span>
            </p>
            <div className="flex flex-col gap-1 min-w-0">
              {q.options.map((opt, oi) => {
                const isPicked = choice === oi;
                const isAnswer = oi === q.answer_index;
                let cls = "border-border-subtle hover:bg-bg-panel-hover text-text-secondary";
                if (answered && isAnswer) cls = "border-accent-emerald/50 bg-accent-emerald/10 text-accent-emerald font-semibold";
                else if (answered && isPicked && !isAnswer) cls = "border-accent-rose/50 bg-accent-rose/10 text-accent-rose";
                else if (answered) cls = "border-border-hairline text-text-muted opacity-60";
                return (
                  <button
                    key={oi}
                    disabled={answered}
                    onClick={() => setPicked((p) => ({ ...p, [qi]: oi }))}
                    className={`w-full min-w-0 text-left text-2xs px-2 py-1.5 rounded-md border transition-all duration-150 break-words [overflow-wrap:anywhere] whitespace-normal ${cls}`}
                  >
                    <span className="font-mono mr-1.5">{String.fromCharCode(65 + oi)}.</span>
                    <FormattedInlineText text={opt} />
                  </button>
                );
              })}
            </div>
            {answered && q.explanation && (
              <p
                className={`m-0 mt-2 px-2 py-1.5 rounded border text-2xs leading-relaxed break-words [overflow-wrap:anywhere] ${
                  isCorrect
                    ? "bg-accent-emerald/10 border-accent-emerald/30 text-accent-emerald"
                    : "bg-accent-amber/10 border-accent-amber/30 text-text-secondary"
                }`}
              >
                <span className="font-bold mr-1">{isCorrect ? "✓" : "Explanation:"}</span>
                <FormattedInlineText text={q.explanation} />
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Main Panel ──────────────────────────────────────────────────────────────
export default function OnboardingPath({ repo, onSelectFile }: Props) {
  const [mode, setMode] = useState<"curriculum" | "classic">("curriculum");
  const [curriculum, setCurriculum] = useState<OnboardCurriculum | null>(null);
  const [data, setData] = useState<Onboarding | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedTiers, setCompletedTiers] = useState<number[]>([]);
  const [solvedByTier, setSolvedByTier] = useState<Record<number, string[]>>({});
  const [classicCompleted, setClassicCompleted] = useState<number[]>([]);

  const loadData = async () => {
    if (loading || !repo) return;
    setLoading(true);
    setError(null);
    setCompletedTiers(loadProgress(progressKey(repo)));
    setClassicCompleted(loadProgress(classicProgressKey(repo)));
    try {
      const curr = await getOnboardCurriculum();
      setCurriculum(curr);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to load onboarding";
      setError(msg);
    } finally {
      setLoading(false);
    }
    // Load Classic levels + Good First Issues in background without blocking Guided Path
    void generateOnboarding()
      .then((onboard) => {
        if (onboard) setData(onboard);
      })
      .catch(() => {
        /* classic LLM path optional when providers are rate-limited */
      });
  };

  useEffect(() => {
    setCurriculum(null);
    setData(null);
    setError(null);
    setCompletedTiers([]);
    setSolvedByTier({});
    setClassicCompleted([]);
    if (repo) void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  const markTierComplete = (tierNum: number) => {
    if (!repo) return;
    setCompletedTiers((prev) => {
      if (prev.includes(tierNum)) return prev;
      const next = [...prev, tierNum];
      try {
        localStorage.setItem(progressKey(repo), JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const handleChallengeSolved = (tierObj: OnboardTier, challengeId: string) => {
    setSolvedByTier((prev) => {
      const cur = prev[tierObj.tier] ?? [];
      if (cur.includes(challengeId)) return prev;
      const updated = [...cur, challengeId];
      const allIds = (tierObj.challenges ?? []).map((c) => c.id);
      if (allIds.length > 0 && allIds.every((id) => updated.includes(id))) {
        markTierComplete(tierObj.tier);
      }
      return { ...prev, [tierObj.tier]: updated };
    });
  };

  const markClassicComplete = (levelNum: number) => {
    if (!repo) return;
    setClassicCompleted((prev) => {
      if (prev.includes(levelNum)) return prev;
      const next = [...prev, levelNum];
      try {
        localStorage.setItem(classicProgressKey(repo), JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const isTierUnlocked = (t: OnboardTier) => {
    if (t.tier === 1) return true;
    return t.prerequisites.every((pr) => completedTiers.includes(pr));
  };

  const totalItems =
    mode === "classic"
      ? data?.levels.length || 3
      : curriculum?.tiers.length || 4;
  const doneCount =
    mode === "classic" ? classicCompleted.length : completedTiers.length;
  const pct = Math.round((doneCount / Math.max(1, totalItems)) * 100);

  if (!repo) return null;

  return (
    <div
      data-testid="student-onboarding-panel"
      className="card p-4 flex flex-col gap-3 overflow-hidden min-w-0"
    >
      {/* Row 1: Title + Refresh */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <GraduationCap size={14} className="text-accent-cyan shrink-0" />
          <h3 className="label-caps">Student Onboarding</h3>
        </div>
        <button
          onClick={() => void loadData()}
          disabled={loading}
          title="Refresh curriculum"
          aria-label="Refresh curriculum"
          className="w-6 h-6 flex items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-bg-panel-hover transition-all shrink-0"
        >
          <RefreshCw size={11} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Row 2: Mode switcher */}
      <div className="grid grid-cols-2 bg-bg-panel-alt rounded-md p-0.5 border border-border-hairline text-[10px]">
        <button
          onClick={() => setMode("curriculum")}
          className={`px-2 py-1 rounded transition-colors text-center whitespace-nowrap ${
            mode === "curriculum"
              ? "bg-accent-cyan/20 text-accent-cyan font-bold"
              : "text-text-muted hover:text-text-secondary"
          }`}
        >
          Guided Path
        </button>
        <button
          onClick={() => setMode("classic")}
          className={`px-2 py-1 rounded transition-colors text-center whitespace-nowrap ${
            mode === "classic"
              ? "bg-accent-cyan/20 text-accent-cyan font-bold"
              : "text-text-muted hover:text-text-secondary"
          }`}
        >
          Classic Quiz
        </button>
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-2xs text-text-muted mb-1">
          <span>{mode === "classic" ? "Classic Quiz Progress" : "Topological Curriculum Progress"}</span>
          <span className="font-mono text-accent-emerald font-semibold">{pct}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-bg-panel-alt border border-border-hairline overflow-hidden">
          <div
            className="h-full bg-accent-emerald transition-all duration-500"
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg text-xs bg-accent-rose/10 border border-accent-rose/25 text-accent-rose">
          {error}
        </div>
      )}

      {loading && !curriculum && !data && (
        <>
          <SkeletonCard lines={2} />
          <SkeletonCard lines={3} />
        </>
      )}

      {/* Mode 1: Topological Guided Path */}
      {mode === "curriculum" && curriculum && (
        <div className="flex flex-col gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 text-2xs text-text-muted">
            <Layers size={11} className="text-accent-cyan shrink-0" />
            <span>
              Tarjan SCC condensation: {curriculum.scc_count} components, {curriculum.dag_edges} DAG edges
            </span>
          </div>

          <div className="flex flex-col gap-2 min-w-0">
            {curriculum.tiers.map((t) => (
              <TierCard
                key={t.tier}
                tier={t}
                unlocked={isTierUnlocked(t)}
                completed={completedTiers.includes(t.tier)}
                solvedIds={solvedByTier[t.tier] ?? []}
                onChallengeSolved={(cid) => handleChallengeSolved(t, cid)}
                onComplete={() => markTierComplete(t.tier)}
                onSelectFile={onSelectFile}
              />
            ))}
          </div>
        </div>
      )}

      {/* Mode 2: Classic Levels */}
      {mode === "classic" && data && (
        <div className="flex flex-col gap-2 min-w-0">
          {data.levels.map((lv) => (
            <div key={lv.level} className="rounded-xl border border-border-subtle bg-bg-panel p-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xs font-bold text-accent-amber">Level {lv.level}: {lv.title}</span>
                {classicCompleted.includes(lv.level) && (
                  <CheckCircle2 size={12} className="text-accent-emerald shrink-0" />
                )}
              </div>
              <p className="text-2xs text-text-muted mt-1 leading-relaxed break-words">{lv.description}</p>
              {lv.quiz.length > 0 && <Quiz quiz={lv.quiz} onPassed={() => markClassicComplete(lv.level)} />}
            </div>
          ))}

          {data.good_first_issues.length > 0 && (
            <div className="pt-2 border-t border-border-subtle min-w-0">
              <p className="label-caps !text-[10px] mb-1.5 flex items-center gap-1.5">
                <Wrench size={10} className="text-accent-emerald" />
                Good First Issues
              </p>
              <div className="flex flex-col gap-2 min-w-0">
                {data.good_first_issues.map((gfi, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => onSelectFile?.(gfi.file)}
                    title={`Focus ${gfi.file} in graph`}
                    className="w-full text-left rounded-lg bg-accent-emerald/5 border border-accent-emerald/20 hover:border-accent-emerald/50 px-2.5 py-2 transition-colors min-w-0 group"
                  >
                    <div className="text-xs font-semibold text-text-primary leading-snug break-words">{gfi.title}</div>
                    <div className="font-mono text-2xs text-accent-cyan mt-0.5 truncate flex items-center gap-1">
                      <span className="truncate">{gfi.file}</span>
                      <ArrowUpRight size={10} className="opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
                    </div>
                    <p className="m-0 mt-1 text-2xs text-text-muted leading-relaxed break-words">{gfi.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
