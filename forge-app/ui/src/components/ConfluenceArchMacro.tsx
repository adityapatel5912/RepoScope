import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Flame, GitBranch, Layers, RefreshCw } from "lucide-react";
import {
  DEFAULT_DEMO_REPO,
  getProjectConfig,
  getProjectOverview,
  isWakingUpResponse,
  type ForgeViewContext,
  type ProjectOverviewResponse,
} from "../bridge";
import { ColdStartBanner } from "./ColdStartBanner";

export interface ConfluenceArchMacroProps {
  ctx: ForgeViewContext;
}

export const ConfluenceArchMacro: React.FC<ConfluenceArchMacroProps> = ({ ctx }) => {
  const [repoUrl, setRepoUrl] = useState(DEFAULT_DEMO_REPO);
  const [repoOverrideInput, setRepoOverrideInput] = useState("");
  const [overview, setOverview] = useState<ProjectOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [wakingState, setWakingState] = useState<{ wakingUp: boolean; message?: string }>({
    wakingUp: false,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSnapshot = useCallback(
    async (targetUrl: string, forceRefresh = false) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await getProjectOverview({
          projectKey: ctx.projectKey,
          repoUrl: targetUrl,
          forceRefresh,
        });
        if (isWakingUpResponse(res)) {
          setWakingState({ wakingUp: true, message: res.error });
          return;
        }
        setWakingState({ wakingUp: false });
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          setOverview(res);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load architecture snapshot.");
      } finally {
        setLoading(false);
      }
    },
    [ctx.projectKey],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cfg = await getProjectConfig(ctx.projectKey);
        if (!active) return;
        const resolved = cfg.repoUrl || DEFAULT_DEMO_REPO;
        setRepoUrl(resolved);
        setRepoOverrideInput(resolved);
        await loadSnapshot(resolved);
      } catch {
        if (!active) return;
        await loadSnapshot(DEFAULT_DEMO_REPO);
      }
    })();
    return () => {
      active = false;
    };
  }, [ctx.projectKey, loadSnapshot]);

  const handleApplyOverride = (e: React.FormEvent) => {
    e.preventDefault();
    const nextUrl = repoOverrideInput.trim() || DEFAULT_DEMO_REPO;
    setRepoUrl(nextUrl);
    void loadSnapshot(nextUrl);
  };

  const arch = overview?.architecture;
  const hotspots = overview?.hotspots?.files?.slice(0, 5) ?? [];
  const tiers = overview?.onboarding?.tiers?.slice(0, 4) ?? [];
  const layers = Object.entries(arch?.layers ?? {});

  return (
    <div className="mx-auto max-w-4xl rounded-lg border border-atlassian-border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-atlassian-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-atlassian-blue" />
            <h2 className="text-sm font-bold text-atlassian-ink">
              RepoScope Live Architecture Snapshot
            </h2>
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-atlassian-muted">{repoUrl}</div>
        </div>

        <form onSubmit={handleApplyOverride} className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <GitBranch className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-atlassian-muted" />
            <input
              type="url"
              value={repoOverrideInput}
              onChange={(e) => setRepoOverrideInput(e.target.value)}
              placeholder="Optional GitHub/Bitbucket URL override"
              aria-label="Repository URL override"
              className="w-60 rounded border border-atlassian-border bg-atlassian-bg py-1 pl-7 pr-2 font-mono text-[11px] text-atlassian-ink focus:border-atlassian-blue focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded border border-atlassian-border bg-white px-2.5 py-1 text-[11px] font-semibold text-atlassian-ink hover:bg-atlassian-bg disabled:opacity-60"
          >
            Load
          </button>
          <button
            type="button"
            onClick={() => void loadSnapshot(repoUrl, true)}
            disabled={loading}
            title="Refresh snapshot"
            className="rounded border border-atlassian-border bg-white p-1 text-atlassian-subtle hover:bg-atlassian-bg disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </form>
      </div>

      <div className="mt-3">
        <ColdStartBanner
          wakingUp={wakingState.wakingUp}
          message={wakingState.message}
          onRetry={() => void loadSnapshot(repoUrl)}
        />
      </div>

      {errorMsg && (
        <div className="mt-2 rounded border border-red-300 bg-atlassian-redSoft px-3 py-2 text-xs text-atlassian-red">
          {errorMsg}
        </div>
      )}

      {/* Architecture Metrics & Hubs */}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded border border-atlassian-border bg-atlassian-bg/50 p-2.5">
          <div className="text-[11px] font-medium text-atlassian-muted">Graph Topology</div>
          <div className="mt-1 font-mono text-base font-bold text-atlassian-ink tabular-nums">
            {arch?.node_count ?? 0} nodes · {arch?.edge_count ?? 0} edges
          </div>
          <div className="mt-1 text-[11px] text-atlassian-subtle">
            {arch?.entry_point_count ?? arch?.entry_points?.length ?? 0} entry points
          </div>
        </div>

        <div className="rounded border border-atlassian-border bg-atlassian-bg/50 p-2.5">
          <div className="text-[11px] font-medium text-atlassian-muted">Architectural Layers</div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {layers.length > 0 ? (
              layers.map(([layer, count]) => (
                <span
                  key={layer}
                  className="rounded border border-atlassian-border bg-white px-1.5 py-0.5 font-mono text-[10px] text-atlassian-ink"
                >
                  {layer}: {count}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-atlassian-muted">No layer breakdown</span>
            )}
          </div>
        </div>

        <div className="rounded border border-atlassian-border bg-atlassian-bg/50 p-2.5">
          <div className="text-[11px] font-medium text-atlassian-muted">Security Posture</div>
          <div className="mt-1 font-mono text-base font-bold text-atlassian-ink tabular-nums">
            {overview?.security_summary?.total ?? 0} findings
          </div>
          <div className="mt-1 text-[11px] text-atlassian-subtle">
            {overview?.security_summary?.critical ?? 0} critical ·{" "}
            {overview?.security_summary?.high ?? 0} high
          </div>
        </div>
      </div>

      {/* Top Hotspots + Onboarding Tiers */}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded border border-atlassian-border p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-atlassian-ink">
            <Flame className="h-3.5 w-3.5 text-atlassian-amber" />
            Top Hotspots (90d Churn)
          </div>
          {hotspots.length === 0 ? (
            <p className="mt-2 text-[11px] text-atlassian-muted">
              No git churn hotspots available.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {hotspots.map((hf) => (
                <li
                  key={hf.path}
                  className="flex items-center justify-between gap-2 rounded bg-atlassian-bg/60 px-2 py-1"
                >
                  <span className="truncate font-mono text-[11px] text-atlassian-ink">
                    {hf.path}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-atlassian-amber tabular-nums">
                    {hf.hotspot_score.toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded border border-atlassian-border p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-atlassian-ink">
            <BookOpen className="h-3.5 w-3.5 text-atlassian-blue" />
            Topological Onboarding Tiers
          </div>
          {tiers.length === 0 ? (
            <p className="mt-2 text-[11px] text-atlassian-muted">
              No onboarding tiers available.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {tiers.map((tier) => (
                <li
                  key={tier.tier}
                  className="rounded bg-atlassian-bg/60 px-2 py-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-atlassian-ink">
                      Tier {tier.tier}: {tier.name}
                    </span>
                    <span className="font-mono text-[10px] text-atlassian-muted">
                      {tier.files.length} files
                    </span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-atlassian-subtle">
                    {tier.files.map((f) => f.label || f.path).join(", ")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
