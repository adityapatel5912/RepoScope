import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  BookOpen,
  Flame,
  GitBranch,
  Network,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import {
  DEFAULT_DEMO_REPO,
  createSecuritySubtask,
  getGraph,
  getJiraCodeGraph,
  getProjectConfig,
  getProjectOverview,
  getSecurityScan,
  isWakingUpResponse,
  saveProjectConfig,
  type ForgeViewContext,
  type GraphEdge,
  type GraphNode,
  type HotspotFile,
  type JiraCodeGraphResponse,
  type ProjectOverviewResponse,
  type SecurityFinding,
  type SecurityScanResponse,
} from "../bridge";
import { ColdStartBanner } from "./ColdStartBanner";
import { GraphCanvas, type GraphViewMode } from "./GraphCanvas";

type ProjectTab = "graphs" | "hotspots" | "security" | "onboarding";

const SAMPLE_PRESETS: Array<{ label: string; url: string; host: string }> = [
  {
    label: "Demo: RepoScope (GitHub)",
    url: DEFAULT_DEMO_REPO,
    host: "GitHub",
  },
  {
    label: "Sample: FastAPI (GitHub)",
    url: "https://github.com/fastapi/fastapi",
    host: "GitHub",
  },
  {
    label: "Sample: Atlassian Connect (Bitbucket)",
    url: "https://bitbucket.org/atlassian/atlassian-connect-express",
    host: "Bitbucket",
  },
];

const ENGINE_LABELS: Array<{ key: string; label: string }> = [
  { key: "cross_file_taint", label: "Cross-File Taint" },
  { key: "secrets_entropy", label: "Secrets & Entropy" },
  { key: "dependency_cve", label: "Dependency CVEs" },
  { key: "injection_sinks", label: "Injection Sinks" },
  { key: "insecure_config", label: "Insecure Config" },
  { key: "auth_bypass", label: "Auth Bypass" },
];

function severityBadgeClass(severity: string): string {
  switch ((severity || "").toLowerCase()) {
    case "critical":
      return "bg-red-100 text-red-800 border-red-300";
    case "high":
      return "bg-orange-100 text-orange-800 border-orange-300";
    case "medium":
      return "bg-amber-100 text-amber-800 border-amber-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}

function renderDiffLines(diffText: string): React.ReactNode {
  return diffText.split("\n").map((line, idx) => {
    let cls = "text-slate-200";
    if (line.startsWith("+") && !line.startsWith("+++")) {
      cls = "bg-emerald-950/60 text-emerald-300";
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      cls = "bg-rose-950/60 text-rose-300";
    } else if (line.startsWith("@@")) {
      cls = "text-sky-300";
    }
    return (
      <div key={idx} className={`whitespace-pre px-2 leading-5 ${cls}`}>
        {line || " "}
      </div>
    );
  });
}

export interface ProjectControlPlaneProps {
  ctx: ForgeViewContext;
}

export const ProjectControlPlane: React.FC<ProjectControlPlaneProps> = ({ ctx }) => {
  const [repoInput, setRepoInput] = useState(DEFAULT_DEMO_REPO);
  const [activeRepoUrl, setActiveRepoUrl] = useState(DEFAULT_DEMO_REPO);
  const [isDemoDefault, setIsDemoDefault] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configNotice, setConfigNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<ProjectTab>("graphs");
  const [graphMode, setGraphMode] = useState<GraphViewMode>("unified");

  const [overview, setOverview] = useState<ProjectOverviewResponse | null>(null);
  const [codeGraph, setCodeGraph] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] }>({
    nodes: [],
    edges: [],
  });
  const [jiraGraph, setJiraGraph] = useState<JiraCodeGraphResponse | null>(null);
  const [securityScan, setSecurityScan] = useState<SecurityScanResponse | null>(null);

  const [loadingOverview, setLoadingOverview] = useState(false);
  const [loadingGraph, setLoadingGraph] = useState(false);
  const [loadingSecurity, setLoadingSecurity] = useState(false);

  const [wakingState, setWakingState] = useState<{ wakingUp: boolean; message?: string }>({
    wakingUp: false,
  });
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [engineFilter, setEngineFilter] = useState<string>("all");
  const [parentIssueKey, setParentIssueKey] = useState<string>(`${ctx.projectKey || "PROJ"}-1`);
  const [subtaskStatus, setSubtaskStatus] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const loadOverviewAndGraphs = useCallback(
    async (targetRepoUrl: string, forceRefresh = false) => {
      const seq = ++loadSeqRef.current;
      setErrorBanner(null);
      setLoadingOverview(true);
      setLoadingGraph(true);

      try {
        const [ovRes, cgRes, jgRes] = await Promise.all([
          getProjectOverview({ projectKey: ctx.projectKey, repoUrl: targetRepoUrl, forceRefresh }),
          getGraph({ projectKey: ctx.projectKey, repoUrl: targetRepoUrl, mode: "graph", includeSymbols: true }),
          getJiraCodeGraph({ projectKey: ctx.projectKey, repoUrl: targetRepoUrl }),
        ]);

        if (seq !== loadSeqRef.current) return;

        const wakingRes = [ovRes, cgRes, jgRes].find((r) => isWakingUpResponse(r));
        if (wakingRes) {
          setWakingState({ wakingUp: true, message: wakingRes.error });
          return;
        }

        setWakingState({ wakingUp: false });

        if (ovRes.error) {
          setErrorBanner(ovRes.error);
        } else {
          setOverview(ovRes);
        }

        if (!cgRes.error) {
          setCodeGraph({
            nodes: cgRes.nodes ?? [],
            edges: cgRes.edges ?? [],
          });
        }
        if (!jgRes.error) {
          setJiraGraph(jgRes);
        }
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setErrorBanner(err instanceof Error ? err.message : "Failed to load project analysis.");
      } finally {
        if (seq === loadSeqRef.current) {
          setLoadingOverview(false);
          setLoadingGraph(false);
        }
      }
    },
    [ctx.projectKey],
  );

  const loadSecurity = useCallback(
    async (targetRepoUrl: string) => {
      setLoadingSecurity(true);
      try {
        const res = await getSecurityScan({
          projectKey: ctx.projectKey,
          repoUrl: targetRepoUrl,
          includeTaint: true,
        });
        if (isWakingUpResponse(res)) {
          setWakingState({ wakingUp: true, message: res.error });
          return;
        }
        setWakingState({ wakingUp: false });
        if (res.error) {
          setErrorBanner(res.error);
        } else {
          setSecurityScan(res);
        }
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : "Failed to run security scan.");
      } finally {
        setLoadingSecurity(false);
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
        const url = cfg.repoUrl || DEFAULT_DEMO_REPO;
        setRepoInput(url);
        setActiveRepoUrl(url);
        setIsDemoDefault(Boolean(cfg.isDemoDefault));
        await loadOverviewAndGraphs(url);
      } catch (err) {
        if (!active) return;
        setErrorBanner(err instanceof Error ? err.message : "Failed to load Forge project configuration.");
      }
    })();
    return () => {
      active = false;
    };
  }, [ctx.projectKey, loadOverviewAndGraphs]);

  useEffect(() => {
    if (activeTab === "security" && !securityScan && !loadingSecurity) {
      void loadSecurity(activeRepoUrl);
    }
  }, [activeTab, securityScan, loadingSecurity, activeRepoUrl, loadSecurity]);

  const handleSaveRepo = async (urlToSave: string) => {
    setSavingConfig(true);
    setConfigNotice(null);
    setErrorBanner(null);
    try {
      const saved = await saveProjectConfig({
        projectKey: ctx.projectKey,
        repoUrl: urlToSave.trim() || DEFAULT_DEMO_REPO,
      });
      setRepoInput(saved.repoUrl);
      setActiveRepoUrl(saved.repoUrl);
      setIsDemoDefault(Boolean(saved.isDemoDefault));
      setSecurityScan(null);
      setConfigNotice({ kind: "ok", text: `Saved repository for ${saved.projectKey}: ${saved.repoUrl}` });
      await loadOverviewAndGraphs(saved.repoUrl, false);
    } catch (err) {
      setConfigNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to save repository URL.",
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUseDemoRepo = () => {
    setRepoInput(DEFAULT_DEMO_REPO);
    void handleSaveRepo(DEFAULT_DEMO_REPO);
  };

  const handleRetryWakeup = () => {
    if (activeTab === "security") {
      void loadSecurity(activeRepoUrl);
    }
    void loadOverviewAndGraphs(activeRepoUrl, false);
  };

  const handleCreateBugSubtask = async (finding: SecurityFinding) => {
    if (!parentIssueKey.trim()) {
      setSubtaskStatus("Enter a parent Jira issue key (e.g. PROJ-1) first.");
      return;
    }
    setSubtaskStatus("Creating Jira sub-task...");
    try {
      const res = await createSecuritySubtask({
        parentKey: parentIssueKey.trim(),
        finding,
      });
      if (res.ok) {
        setSubtaskStatus(`Created remediation sub-task ${res.key || res.id} under ${parentIssueKey.trim()}.`);
      } else {
        setSubtaskStatus(res.error || "Could not create Jira sub-task.");
      }
    } catch (err) {
      setSubtaskStatus(err instanceof Error ? err.message : "Failed to create Jira sub-task.");
    }
  };

  const hotspotFiles: HotspotFile[] = overview?.hotspots?.files ?? [];
  const busFactorRisks = useMemo(() => {
    const byAuthor = new Map<string, number>();
    for (const f of hotspotFiles) {
      if (f.primary_author) {
        byAuthor.set(f.primary_author, (byAuthor.get(f.primary_author) ?? 0) + 1);
      }
    }
    const topHotspots = hotspotFiles.slice(0, 15);
    return {
      authorDistribution: Array.from(byAuthor.entries()).sort((a, b) => b[1] - a[1]),
      concentratedFiles: topHotspots.filter((f) => f.hotspot_score >= 0.45 && Boolean(f.primary_author)),
    };
  }, [hotspotFiles]);

  const filteredFindings = useMemo(() => {
    const list = securityScan?.flags ?? [];
    return list.filter((f) => {
      if (severityFilter !== "all" && (f.severity || "").toLowerCase() !== severityFilter) {
        return false;
      }
      if (engineFilter !== "all" && (f.engine || "").toLowerCase() !== engineFilter) {
        return false;
      }
      return true;
    });
  }, [securityScan, severityFilter, engineFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4">
      {/* Header & Repo URL Configuration Bar */}
      <header className="rounded-lg border border-atlassian-border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-atlassian-blue text-white">
                <Network className="h-4 w-4" />
              </span>
              <h1 className="text-base font-bold text-atlassian-ink">
                RepoScope Code Intelligence
              </h1>
              <span className="rounded bg-atlassian-blueSoft px-2 py-0.5 font-mono text-[11px] font-semibold text-atlassian-blue">
                Project: {ctx.projectKey}
              </span>
              {isDemoDefault && (
                <span className="rounded bg-atlassian-purpleSoft px-2 py-0.5 text-[11px] font-medium text-atlassian-purple">
                  Demo Repo Active
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-atlassian-subtle">
              Deterministic Tree-sitter AST graph, Jira ↔ Code cross-linking, git hotspots, 6-engine taint security, and topological onboarding.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseDemoRepo}
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-md border border-atlassian-purple bg-atlassian-purpleSoft px-3 py-1.5 text-xs font-semibold text-atlassian-purple transition hover:bg-purple-100 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Use Demo Repo (RepoScope)
            </button>
            <button
              type="button"
              onClick={() => void loadOverviewAndGraphs(activeRepoUrl, true)}
              disabled={loadingOverview}
              className="inline-flex items-center gap-1.5 rounded-md border border-atlassian-border bg-white px-2.5 py-1.5 text-xs font-medium text-atlassian-ink hover:bg-atlassian-bg disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? "animate-spin" : ""}`} />
              Refresh Index
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveRepo(repoInput);
          }}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <div className="relative min-w-[260px] flex-1">
            <GitBranch className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-atlassian-muted" />
            <input
              type="url"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="https://github.com/owner/repo or https://bitbucket.org/workspace/repo"
              className="w-full rounded-md border border-atlassian-border bg-atlassian-bg py-1.5 pl-8 pr-3 font-mono text-xs text-atlassian-ink focus:border-atlassian-blue focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-1.5 rounded-md bg-atlassian-blue px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-atlassian-blueHover disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {savingConfig ? "Saving..." : "Save & Analyze"}
          </button>
        </form>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-atlassian-muted">Quick presets:</span>
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                setRepoInput(preset.url);
                void handleSaveRepo(preset.url);
              }}
              className="rounded border border-atlassian-border bg-atlassian-bg px-2 py-0.5 text-[11px] text-atlassian-subtle transition hover:border-atlassian-blue hover:text-atlassian-blue"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {configNotice && (
          <div
            className={`mt-2 rounded px-2.5 py-1.5 text-xs ${
              configNotice.kind === "ok"
                ? "bg-atlassian-greenSoft text-atlassian-green"
                : "bg-atlassian-redSoft text-atlassian-red"
            }`}
          >
            {configNotice.text}
          </div>
        )}
      </header>

      <ColdStartBanner
        wakingUp={wakingState.wakingUp}
        message={wakingState.message}
        onRetry={handleRetryWakeup}
      />

      {errorBanner && (
        <div className="rounded-md border border-red-300 bg-atlassian-redSoft px-3.5 py-2.5 text-xs text-atlassian-red">
          {errorBanner}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="text-[11px] font-medium text-atlassian-muted">Graph Nodes / Edges</div>
          <div className="mt-1 font-mono text-lg font-bold text-atlassian-ink tabular-nums">
            {overview?.architecture?.node_count ?? codeGraph.nodes.length}{" "}
            <span className="text-xs font-normal text-atlassian-muted">
              / {overview?.architecture?.edge_count ?? codeGraph.edges.length} edges
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="text-[11px] font-medium text-atlassian-muted">Jira ↔ Code Links</div>
          <div className="mt-1 font-mono text-lg font-bold text-atlassian-purple tabular-nums">
            {jiraGraph?.summary?.linked_issues ?? 0}{" "}
            <span className="text-xs font-normal text-atlassian-muted">
              / {jiraGraph?.summary?.jira_issues ?? jiraGraph?.issueCount ?? 0} issues
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="text-[11px] font-medium text-atlassian-muted">Tracked Hotspots (90d)</div>
          <div className="mt-1 font-mono text-lg font-bold text-atlassian-ink tabular-nums">
            {overview?.hotspots?.total_files ?? hotspotFiles.length}
          </div>
        </div>
        <div className="rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
          <div className="text-[11px] font-medium text-atlassian-muted">Security Findings</div>
          <div className="mt-1 font-mono text-lg font-bold text-atlassian-red tabular-nums">
            {overview?.security_summary?.total ?? securityScan?.total_flags ?? 0}{" "}
            <span className="text-xs font-normal text-atlassian-muted">
              ({overview?.security_summary?.critical ?? 0} crit · {overview?.security_summary?.high ?? 0} high)
            </span>
          </div>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <nav className="flex flex-wrap items-center gap-1 border-b border-atlassian-border">
        {[
          { id: "graphs" as const, label: "Graphs", icon: Network },
          { id: "hotspots" as const, label: "Hotspots & Bus Factor", icon: Flame },
          { id: "security" as const, label: "Security & Taint", icon: ShieldAlert },
          { id: "onboarding" as const, label: "Onboarding Path", icon: BookOpen },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "border-atlassian-blue text-atlassian-blue"
                  : "border-transparent text-atlassian-subtle hover:text-atlassian-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </nav>

      {/* Tab 1: Graphs */}
      {activeTab === "graphs" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-atlassian-border bg-white p-0.5 shadow-sm">
              {[
                { id: "code" as const, label: "Code Graph (Bitbucket/GitHub)" },
                { id: "jira" as const, label: "Jira Work Graph" },
                { id: "unified" as const, label: "Unified Jira ↔ Code Graph" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGraphMode(m.id)}
                  className={`rounded px-3 py-1.5 text-xs font-semibold transition ${
                    graphMode === m.id
                      ? "bg-atlassian-blue text-white"
                      : "text-atlassian-subtle hover:bg-atlassian-bg hover:text-atlassian-ink"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] text-atlassian-muted">
              Click any node to inspect file, symbol, status, and incoming/outgoing dependencies.
            </div>
          </div>

          <GraphCanvas
            mode={graphMode}
            codeNodes={codeGraph.nodes}
            codeEdges={codeGraph.edges}
            jiraNodes={jiraGraph?.nodes ?? []}
            jiraEdges={jiraGraph?.edges ?? []}
            loading={loadingGraph}
            repoUrl={activeRepoUrl}
          />
        </div>
      )}

      {/* Tab 2: Hotspots & Bus Factor */}
      {activeTab === "hotspots" && (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-atlassian-border bg-white p-3.5 shadow-sm md:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-atlassian-ink">
                  High-Churn & High-Centrality Hotspots
                </h2>
                <span className="text-[11px] text-atlassian-muted">
                  Window: {overview?.hotspots?.window_days ?? 90} days
                </span>
              </div>

              {hotspotFiles.length === 0 ? (
                <p className="mt-3 text-xs text-atlassian-muted">
                  {overview?.hotspots?.reason || "No recent git churn metrics available for this repository."}
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-atlassian-border text-[11px] text-atlassian-muted">
                        <th className="py-1.5 pr-3 font-medium">File</th>
                        <th className="px-2 py-1.5 font-medium">Hotspot</th>
                        <th className="px-2 py-1.5 font-medium">Churn</th>
                        <th className="px-2 py-1.5 font-medium">Commits</th>
                        <th className="px-2 py-1.5 font-medium">Primary Author</th>
                        <th className="py-1.5 pl-2 font-medium">Co-Changes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-atlassian-border">
                      {hotspotFiles.slice(0, 20).map((hf) => (
                        <tr key={hf.path} className="hover:bg-atlassian-bg/60">
                          <td className="py-2 pr-3 font-mono text-[11px] font-medium text-atlassian-ink">
                            {hf.path}
                          </td>
                          <td className="px-2 py-2 font-mono tabular-nums">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                hf.hotspot_score >= 0.7
                                  ? "bg-atlassian-redSoft text-atlassian-red"
                                  : hf.hotspot_score >= 0.4
                                    ? "bg-atlassian-amberSoft text-atlassian-amber"
                                    : "bg-slate-100 text-atlassian-subtle"
                              }`}
                            >
                              {hf.hotspot_score.toFixed(2)}
                            </span>
                          </td>
                          <td className="px-2 py-2 font-mono tabular-nums text-atlassian-subtle">
                            {hf.churn_score} (+{hf.lines_added}/-{hf.lines_deleted})
                          </td>
                          <td className="px-2 py-2 font-mono tabular-nums">{hf.commits}</td>
                          <td className="px-2 py-2 text-atlassian-ink">{hf.primary_author || "—"}</td>
                          <td className="py-2 pl-2 font-mono text-[11px] text-atlassian-muted">
                            {hf.co_changes && hf.co_changes.length > 0
                              ? hf.co_changes
                                  .slice(0, 2)
                                  .map(([p, c]) => `${p.split("/").pop()} (${c})`)
                                  .join(", ")
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-atlassian-border bg-white p-3.5 shadow-sm">
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-atlassian-amber" />
                <h2 className="text-sm font-semibold text-atlassian-ink">Bus Factor Warnings</h2>
              </div>
              <p className="mt-1 text-xs text-atlassian-subtle">
                High-hotspot files concentrated around a single primary contributor increase review and outage risk.
              </p>

              <div className="mt-3 space-y-2">
                {busFactorRisks.concentratedFiles.length === 0 ? (
                  <div className="rounded bg-atlassian-greenSoft px-2.5 py-2 text-xs text-atlassian-green">
                    No concentrated bus-factor warnings flagged in top hotspots.
                  </div>
                ) : (
                  busFactorRisks.concentratedFiles.slice(0, 6).map((f) => (
                    <div
                      key={f.path}
                      className="rounded border border-amber-200 bg-atlassian-amberSoft/60 px-2.5 py-2 text-xs"
                    >
                      <div className="truncate font-mono text-[11px] font-semibold text-atlassian-ink">
                        {f.path}
                      </div>
                      <div className="mt-0.5 text-[11px] text-atlassian-subtle">
                        Primary owner: <span className="font-semibold">{f.primary_author}</span> · Score{" "}
                        <span className="font-mono tabular-nums">{f.hotspot_score.toFixed(2)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {busFactorRisks.authorDistribution.length > 0 && (
                <div className="mt-4 border-t border-atlassian-border pt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-atlassian-muted">
                    Primary File Ownership
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs">
                    {busFactorRisks.authorDistribution.slice(0, 5).map(([author, count]) => (
                      <li key={author} className="flex items-center justify-between">
                        <span className="truncate text-atlassian-ink">{author}</span>
                        <span className="font-mono text-[11px] text-atlassian-muted tabular-nums">
                          {count} files
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Security & Taint */}
      {activeTab === "security" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-atlassian-border bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                aria-label="Filter by severity"
                className="rounded border border-atlassian-border bg-atlassian-bg px-2.5 py-1 text-xs text-atlassian-ink"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                value={engineFilter}
                onChange={(e) => setEngineFilter(e.target.value)}
                aria-label="Filter by engine"
                className="rounded border border-atlassian-border bg-atlassian-bg px-2.5 py-1 text-xs text-atlassian-ink"
              >
                <option value="all">All 6 Security Engines</option>
                {ENGINE_LABELS.map((eng) => (
                  <option key={eng.key} value={eng.key}>
                    {eng.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] text-atlassian-muted" htmlFor="parent-issue-input">
                Parent issue for sub-task:
              </label>
              <input
                id="parent-issue-input"
                type="text"
                value={parentIssueKey}
                onChange={(e) => setParentIssueKey(e.target.value)}
                className="w-24 rounded border border-atlassian-border bg-atlassian-bg px-2 py-1 font-mono text-xs text-atlassian-ink"
              />
              <button
                type="button"
                onClick={() => void loadSecurity(activeRepoUrl)}
                disabled={loadingSecurity}
                className="inline-flex items-center gap-1 rounded border border-atlassian-border bg-white px-2.5 py-1 text-xs font-medium text-atlassian-ink hover:bg-atlassian-bg"
              >
                <RefreshCw className={`h-3 w-3 ${loadingSecurity ? "animate-spin" : ""}`} />
                Rescan
              </button>
            </div>
          </div>

          {/* 6-Engine Breakdown Pills */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {ENGINE_LABELS.map((eng) => {
              const count = securityScan?.summary?.by_engine?.[eng.key] ?? 0;
              return (
                <button
                  key={eng.key}
                  type="button"
                  onClick={() => setEngineFilter(engineFilter === eng.key ? "all" : eng.key)}
                  className={`rounded-md border px-2.5 py-2 text-left transition ${
                    engineFilter === eng.key
                      ? "border-atlassian-blue bg-atlassian-blueSoft"
                      : "border-atlassian-border bg-white hover:bg-atlassian-bg"
                  }`}
                >
                  <div className="text-[10px] font-medium text-atlassian-muted">{eng.label}</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-atlassian-ink tabular-nums">
                    {count}
                  </div>
                </button>
              );
            })}
          </div>

          {subtaskStatus && (
            <div className="rounded-md border border-blue-200 bg-atlassian-blueSoft px-3 py-2 text-xs text-atlassian-ink">
              {subtaskStatus}
            </div>
          )}

          {loadingSecurity ? (
            <div className="rounded-lg border border-atlassian-border bg-white p-6 text-center text-xs text-atlassian-muted">
              Running 6-engine static security & cross-file taint scan...
            </div>
          ) : filteredFindings.length === 0 ? (
            <div className="rounded-lg border border-atlassian-border bg-white p-6 text-center text-xs text-atlassian-muted">
              No findings match the selected severity/engine filters.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFindings.slice(0, 40).map((finding, idx) => (
                <article
                  key={`${finding.file}:${finding.line}:${idx}`}
                  className="rounded-lg border border-atlassian-border bg-white p-3.5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${severityBadgeClass(
                          finding.severity,
                        )}`}
                      >
                        {finding.severity}
                      </span>
                      {finding.cwe && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-atlassian-ink">
                          {finding.cwe}
                        </span>
                      )}
                      {finding.engine && (
                        <span className="rounded bg-atlassian-purpleSoft px-1.5 py-0.5 text-[10px] font-medium text-atlassian-purple">
                          {finding.engine}
                        </span>
                      )}
                      <span className="font-mono text-xs font-semibold text-atlassian-ink">
                        {finding.file}:{finding.line}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCreateBugSubtask(finding)}
                      className="inline-flex items-center gap-1 rounded border border-atlassian-blue bg-white px-2.5 py-1 text-[11px] font-semibold text-atlassian-blue hover:bg-atlassian-blueSoft"
                    >
                      <AlertOctagon className="h-3 w-3" />
                      Create Sub-task
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-atlassian-ink">{finding.detail}</p>
                  {finding.suggestion && (
                    <p className="mt-1 text-xs text-atlassian-subtle">
                      <span className="font-semibold">Remediation:</span> {finding.suggestion}
                    </p>
                  )}

                  {finding.patch_preview?.diff && (
                    <div className="mt-2.5 overflow-x-auto rounded-md border border-slate-800 bg-slate-950 py-1.5 font-mono text-[11px]">
                      <div className="border-b border-slate-800 px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Redacted Remediation Diff Preview
                      </div>
                      {renderDiffLines(finding.patch_preview.diff)}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Onboarding Path */}
      {activeTab === "onboarding" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-atlassian-border bg-white px-3.5 py-2.5 shadow-sm">
            <div className="text-xs text-atlassian-subtle">
              Kahn topological reading path: start with leaf foundations and work upward toward API boundaries.
            </div>
            <div className="font-mono text-[11px] text-atlassian-muted tabular-nums">
              {overview?.onboarding?.total_tiers ?? overview?.onboarding?.tiers?.length ?? 0} tiers ·{" "}
              {overview?.onboarding?.dag_edges ?? 0} DAG edges ·{" "}
              {overview?.onboarding?.scc_count ?? 0} cycles
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {(overview?.onboarding?.tiers ?? []).map((tier) => (
              <div
                key={tier.tier}
                className="rounded-lg border border-atlassian-border bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-atlassian-blueSoft px-2 py-0.5 font-mono text-[11px] font-bold text-atlassian-blue">
                    Tier {tier.tier}
                  </span>
                  <span className="text-[11px] text-atlassian-muted">{tier.files.length} key modules</span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-atlassian-ink">{tier.name}</h3>
                {tier.description && (
                  <p className="mt-0.5 text-xs text-atlassian-subtle">{tier.description}</p>
                )}

                <ul className="mt-3 space-y-2">
                  {tier.files.map((f) => (
                    <li
                      key={f.path}
                      className="rounded border border-atlassian-border bg-atlassian-bg/60 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs font-semibold text-atlassian-ink">
                          {f.path}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-atlassian-muted tabular-nums">
                          in:{f.in_degree} · out:{f.out_degree}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-atlassian-subtle">{f.why}</p>
                      {f.scc_group && f.scc_group.length > 1 && (
                        <div className="mt-1 text-[10px] font-medium text-atlassian-amber">
                          Dependency cycle ({f.scc_group.length} files): {f.scc_group.join(" ↔ ")}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
