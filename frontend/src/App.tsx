import { useState, useCallback, useRef, useEffect } from "react";
import type { CitationItem, ChatAction } from "./api/client";
import TopBar, { type ViewMode } from "./components/TopBar";
import LeftPanel from "./components/LeftPanel";
import GraphCanvas from "./components/GraphView";
import MindMapView from "./components/MindMapView";
import ChatPanel from "./components/ChatPanel";
import StatusBar from "./components/StatusBar";
import Toasts, { toast } from "./components/Toasts";
import ShortcutsModal from "./components/ShortcutsModal";
import EditorSettings from "./components/EditorSettings";
import HarnessModal from "./components/HarnessModal";
import ReversePromptModal from "./components/ReversePromptModal";
import ScaffoldModal from "./components/ScaffoldModal";
import { useKeyboard } from "./hooks/useKeyboard";
import { useRepoLoader } from "./hooks/useRepoLoader";
import type { TourGraphState } from "./components/GraphView";
import { FolderTree, MessageSquare, ChevronDown } from "lucide-react";
import { getGraph, getStatus } from "./api/client";
import type { ContextPayload } from "./api/client";
import { generateReversePrompt, generateScaffold, type Scaffold } from "./api/features";
import { streamLocalEvents } from "./api/local";
import { openInEditor } from "./utils/openInEditor";
import { loadIdePrefs, type IdePrefs } from "./utils/ideLinks";
import type { BrowserGraph } from "./api/localBrowser";
import { isFirebaseHybridConfigured } from "./api/firebaseHybridAI";

type Mode = "understanding" | "tracking" | "incident";

interface RepoInfo {
  owner: string;
  repo: string;
  file_count?: number;
  node_count?: number;
  edge_count?: number;
  readme_length?: number;
}

const LAYOUT_KEY = "reposcope-layout";
const STUDENT_MODE_KEY = "reposcope-student-mode";

interface PersistedLayout {
  sidebarCollapsed?: boolean;
  chatCollapsed?: boolean;
  chatHeightPct?: number;   // chat height as % of main column
}

function loadSavedLayout(): PersistedLayout {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    return raw ? (JSON.parse(raw) as PersistedLayout) : {};
  } catch {
    return {};
  }
}

function loadStudentMode(): boolean {
  try {
    return localStorage.getItem(STUDENT_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

function persistLayout(patch: PersistedLayout) {
  try {
    const next = { ...loadSavedLayout(), ...patch };
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — layout just won't persist */
  }
}

// ── Collapsed sidebar rail (click to re-expand) ─────────────────────────────
function PanelRail({ onExpand }: { onExpand: () => void }) {
  return (
    <button
      onClick={onExpand}
      aria-label="Expand sidebar"
      title="Expand sidebar (Ctrl+B)"
      className="
        w-full h-full flex flex-col items-center gap-3 pt-3 cursor-pointer
        bg-bg-panel hover:bg-bg-panel-alt transition-colors duration-150
        border-r-[1.5px] border-border-subtle
      "
    >
      <span className="text-accent-cyan"><FolderTree size={16} /></span>
      <span className="rail-vertical-label text-text-muted">Explorer</span>
    </button>
  );
}

export default function App() {
  const [repo,        setRepo]        = useState<string | null>(null);
  const [repoInfo,    setRepoInfo]    = useState<RepoInfo | null>(null);
  const [mode,        setMode]        = useState<Mode>("understanding");
  const [viewMode,    setViewMode]    = useState<ViewMode>("graph");
  const [mindmapFocusNodeId, setMindmapFocusNodeId] = useState<string | null>(null);
  const [rawNodes,    setRawNodes]    = useState<unknown[]>([]);
  const [rawEdges,    setRawEdges]    = useState<unknown[]>([]);
  const [tracking,    setTracking]    = useState<unknown>(null);
  const [contextInfo, setContextInfo] = useState<ContextPayload | null>(null);
  const [tokenCount,  setTokenCount]  = useState(0);
  const [lastEvent,   setLastEvent]   = useState("");
  const [debugMode,   setDebugMode]   = useState(false);
  const [prefill,     setPrefill]     = useState<string | undefined>(undefined);
  const [studentMode, setStudentMode] = useState(loadStudentMode);
  /**
   * True when the loaded repository is a local directory.
   *
   * It drives the LOCAL MODE badge and the live-update subscription. Both
   * are local-mode-only: a repository cloned from GitHub is a snapshot in
   * a temp directory, and there is nothing to watch.
   */
  const [isLocal, setIsLocal] = useState(false);
  /** A short label for the last live-graph update, shown in the status bar. */
  const [liveUpdate, setLiveUpdate] = useState<string | null>(null);
  /**
   * The absolute path of the repository on this machine.
   *
   * In local mode the backend knows it — it is reading the files off
   * the disk. That is what lets "Open in editor" work with no
   * configuration at all.
   */
  const [localRoot, setLocalRoot] = useState<string | null>(null);
  /**
   * A folder the user opened through the browser's File System Access API.
   *
   * This is a PREVIEW, not the loaded repository: the graph was parsed in
   * the browser and the server knows nothing about it. The flag is what
   * labels the canvas and disables the server-backed actions in the
   * drawer, so a preview can never masquerade as a full analysis.
   */
  const [browserPreview, setBrowserPreview] = useState<{ name: string } | null>(null);
  /** The editor settings modal. */
  const [showEditorSettings, setShowEditorSettings] = useState(false);
  const [idePrefs, setIdePrefs] = useState<IdePrefs>(() => loadIdePrefs());
  /** Nine-agent harness configurator modal (Phase 3). */
  const [showHarnessModal, setShowHarnessModal] = useState(false);
  /** Lifted Reverse-Prompt & Scaffold modal states (available from both Graph & Mind Map). */
  const [promptBusy, setPromptBusy] = useState(false);
  const [reversePrompt, setReversePrompt] = useState<string | null>(null);
  const [scaffoldBusy, setScaffoldBusy] = useState(false);
  const [scaffold, setScaffold] = useState<Scaffold | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const modalReqIdRef = useRef(0);

  // Tour + impact graph highlighting
  const [highlightNode, setHighlightNode]       = useState<string | null>(null);
  const [tourState, setTourState]               = useState<TourGraphState | null>(null);
  const [impactTarget, setImpactTarget]         = useState<string | null>(null);
  const [impactDirect, setImpactDirect]         = useState<string[]>([]);
  const [impactTransitive, setImpactTransitive] = useState<string[]>([]);
  const [showShortcuts, setShowShortcuts]       = useState(false);

  // Drawer-triggered feature requests ("Analyze impact" / "Start tour from here")
  const [tourRequest, setTourRequest]           = useState<{ topic: string; ts: number } | null>(null);
  const [impactRequest, setImpactRequest]       = useState<{ target: string; ts: number } | null>(null);

  // ── Shell layout state (persisted) ──
  const saved = useRef<PersistedLayout>(loadSavedLayout());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    saved.current.sidebarCollapsed ?? (typeof window !== "undefined" ? window.innerWidth < 1024 : false)
  );
  const [chatCollapsed, setChatCollapsed]       = useState(saved.current.chatCollapsed ?? false);
  const [chatHeightPct, setChatHeightPct]       = useState(saved.current.chatHeightPct ?? 40);
  const mainRef = useRef<HTMLElement>(null);

  // ── Repo loading (TopBar input) ──
  const handleLoaded = useCallback((info: RepoInfo) => {
    setBrowserPreview(null);
    setRepo(`${info.owner}/${info.repo}`);
    setRepoInfo(info);
    setRawNodes([]);
    setRawEdges([]);
    setTracking(null);
    setContextInfo(null);
    setTokenCount(0);
    setTourState(null);
    setHighlightNode(null);
    setImpactTarget(null);
    setImpactDirect([]);
    setImpactTransitive([]);
    // Eagerly fetch the graph so it renders immediately without needing a chat query
    const fetchInitialGraph = (attempt = 0) => {
      getGraph().then((g) => {
        if (g?.nodes?.length) {
          setRawNodes(g.nodes);
          setRawEdges(g.edges ?? []);
          setRepoInfo((prev) =>
            prev
              ? {
                  ...prev,
                  node_count: g.nodes.length,
                  edge_count: (g.edges ?? []).length,
                }
              : prev,
          );
        }
      }).catch(() => {
        if (attempt < 1) {
          setTimeout(() => fetchInitialGraph(attempt + 1), 1500);
        }
      });
    };
    fetchInitialGraph();
  }, []);

  /**
   * Show a folder the browser parsed.
   *
   * The canvas gets the graph immediately. Everything server-backed —
   * chat, tracking, impact, tours — still refers to the loaded
   * repository, so the preview is labelled and those actions are hidden
   * in the drawer. This is a map, not a second backend.
   */
  const handleBrowserGraph = useCallback((graph: BrowserGraph) => {
    setBrowserPreview({ name: graph.name });
    setRawNodes(graph.nodes);
    setRawEdges(graph.edges);
    setRepo(graph.name);
    setRepoInfo({
      owner: "",
      repo: graph.name,
      file_count: graph.files,
      node_count: graph.nodes.length,
      edge_count: graph.edges.length,
    });
    setTracking(null);
    setContextInfo(null);
    setTokenCount(0);
    setLiveUpdate(null);
    setIsLocal(false);
    setLocalRoot(null);
    setTourState(null);
    setHighlightNode(null);
    setImpactTarget(null);
    setImpactDirect([]);
    setImpactTransitive([]);
  }, []);

  const loader = useRepoLoader(handleLoaded);

  // ── Pick up a repository that is already loaded on the backend ───────────
  // The CLI loads the repository server-side (`reposcope run .`), so the
  // browser must show it on open instead of waiting for someone to type a
  // GitHub URL. This is also what lets the browser-QA harness render a
  // graph without cloning anything over the network.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [status, graph] = await Promise.all([getStatus(), getGraph()]);
        if (cancelled) return;
        const loadedRepo = status?.repo as string | undefined;
        if (loadedRepo) {
          const owner = (status?.owner as string | undefined) ?? "";
          const readme = (status?.readme as string | undefined) ?? "";
          setRepo(owner ? `${owner}/${loadedRepo}` : loadedRepo);
          setRepoInfo({
            owner,
            repo: loadedRepo,
            file_count: status?.file_count as number | undefined,
            node_count: graph?.nodes?.length ?? undefined,
            edge_count: graph?.edges?.length ?? undefined,
            readme_length: readme.length || undefined,
          });
        }
        // `is_local` is set by `load_local_repo` — the CLI's path. It is
        // what tells the UI to show the privacy badge and to subscribe to
        // the live-graph stream.
        setIsLocal(Boolean(status?.is_local));
        // In local mode the backend knows the absolute path of the
        // repository, which is what makes "Open in editor" work without
        // the user configuring a workspace root.
        const root = (status?.local_path as string | undefined) ?? "";
        setLocalRoot(status?.is_local ? root || null : null);
        if (graph?.nodes?.length) {
          setRawNodes(graph.nodes);
          setRawEdges(graph.edges ?? []);
        }
      } catch {
        // No repository loaded — the empty state is the correct UI.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const clearRepo = useCallback(() => {
    setBrowserPreview(null);
    setRepo(null);
    setRepoInfo(null);
    setRawNodes([]);
    setRawEdges([]);
    setTracking(null);
    setContextInfo(null);
    setTokenCount(0);
    loader.setUrl("");
    loader.setUrlError(null);
    clearHighlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loader]);

  const clearHighlights = useCallback(() => {
    setHighlightNode(null);
    setImpactTarget(null);
    setImpactDirect([]);
    setImpactTransitive([]);
  }, []);

  // ── Chat height drag (graph ⇅ chat divider) ──
  const startChatResize = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    const mainEl = mainRef.current;
    if (!mainEl) return;
    const rect = mainEl.getBoundingClientRect();
    const onMove = (ev: PointerEvent) => {
      const fromBottom = rect.bottom - ev.clientY;
      const pct = Math.min(70, Math.max(18, (fromBottom / rect.height) * 100));
      setChatHeightPct(pct);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setChatHeightPct((p) => {
        persistLayout({ chatHeightPct: p });
        return p;
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, []);

  // ── Global keyboard shortcuts ─────────────────────────────────────────────
  useKeyboard({
    "Mod+k": () => document.getElementById("repo-url-input")?.focus(),
    "Mod+1": () => setMode("understanding"),
    "Mod+2": () => setMode("tracking"),
    "Mod+3": () => setMode("incident"),
    "Mod+b": () => setSidebarCollapsed((v) => { persistLayout({ sidebarCollapsed: !v }); return !v; }),
    "Mod+j": () => setChatCollapsed((v) => { persistLayout({ chatCollapsed: !v }); return !v; }),
    "Escape": () => {
      setShowShortcuts(false);
      clearHighlights();
    },
    "?": () => setShowShortcuts((v) => !v),
  });

  const handleContext = useCallback((ctx: ContextPayload) => {
    setRawNodes(ctx.nodes ?? []);
    setRawEdges(ctx.edges ?? []);
    setContextInfo(ctx);
  }, []);

  // ── Open in the editor (Milestone 2.1) ───────────────────────────────────
  //
  // "Always ask" is honoured here rather than inside the helper, so the
  // confirmation is a normal browser dialog the user already knows.
  const handleOpenInEditor = useCallback(
    async (path: string, line: number) => {
      if (idePrefs.alwaysAsk) {
        const target = line ? `${path}:${line}` : path;
        const ok = window.confirm(`Open ${target} in your editor?`);
        if (!ok) return;
      }
      await openInEditor({ path, line }, localRoot);
    },
    [idePrefs.alwaysAsk, localRoot],
  );

  const handleCitationClick = useCallback((citation: CitationItem) => {
    setViewMode("mindmap");
    if (citation.node_id) {
      setMindmapFocusNodeId(citation.node_id);
    }
    if (citation.path) {
      void handleOpenInEditor(citation.path, citation.start_line ?? 1);
    }
  }, [handleOpenInEditor]);

  const runReversePrompt = useCallback(async (nodeId?: string | null, promptMode?: string) => {
    if (promptBusy) return;
    const id = ++modalReqIdRef.current;
    setPromptBusy(true);
    try {
      const opts: { target_node_id?: string; mode?: string } = {};
      if (nodeId) opts.target_node_id = nodeId;
      if (promptMode) opts.mode = promptMode;
      const { prompt } = await generateReversePrompt(
        Object.keys(opts).length > 0 ? opts : undefined,
      );
      if (id !== modalReqIdRef.current) return;
      setReversePrompt(prompt);
    } catch (e: unknown) {
      if (id !== modalReqIdRef.current) return;
      const msg = e instanceof Error ? e.message : "Failed to generate build prompt";
      toast.error(msg);
    } finally {
      if (id === modalReqIdRef.current) setPromptBusy(false);
    }
  }, [promptBusy]);

  const runScaffold = useCallback(async () => {
    if (scaffoldBusy) return;
    const id = ++modalReqIdRef.current;
    setScaffoldBusy(true);
    try {
      const data = await generateScaffold();
      if (id !== modalReqIdRef.current) return;
      setReversePrompt(null);
      setScaffold(data);
      toast.success(`Scaffold ready — ${data.files.length} files`);
    } catch (e: unknown) {
      if (id !== modalReqIdRef.current) return;
      const msg = e instanceof Error ? e.message : "Failed to generate scaffold";
      toast.error(msg);
    } finally {
      if (id === modalReqIdRef.current) setScaffoldBusy(false);
    }
  }, [scaffoldBusy]);

  useEffect(() => {
    const onOpenScaffold = () => { void runScaffold(); };
    const onOpenRP = () => { void runReversePrompt(selectedNodeId); };
    window.addEventListener("reposcope:open-scaffold", onOpenScaffold);
    window.addEventListener("reposcope:open-reverse-prompt", onOpenRP);
    return () => {
      window.removeEventListener("reposcope:open-scaffold", onOpenScaffold);
      window.removeEventListener("reposcope:open-reverse-prompt", onOpenRP);
    };
  }, [runScaffold, runReversePrompt, selectedNodeId]);

  const handleChatAction = useCallback((act: ChatAction) => {
    if (act.kind === "tour") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      setTourRequest({ topic: act.track ?? "request_lifecycle", ts: Date.now() });
      toast.success(`Starting ${act.title}`);
    } else if (act.kind === "impact") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      setImpactRequest({ target: act.target ?? "main.py", ts: Date.now() });
      toast.success(`Simulating impact for ${act.target ?? "main.py"}`);
    } else if (act.kind === "pr_impact") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      window.setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent("reposcope:select-pr", {
            detail: { prNumber: act.pr_number, autoRun: Boolean(act.pr_number) },
          }),
        );
      }, 60);
      toast.success(`Opening PR Bot${act.pr_number ? ` for PR #${act.pr_number}` : ""}`);
    } else if (act.kind === "onboarding") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      try { localStorage.setItem(STUDENT_MODE_KEY, "1"); } catch { /* ignore */ }
      setStudentMode(true);
      toast.success("Switched to Student Onboarding Mode");
    } else if (act.kind === "metrics") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      setMode("tracking");
      if (act.view) {
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent("reposcope:tracking-view", { detail: { view: act.view } }));
        }, 60);
      }
      toast.success("Switched to Repository Metrics & Tracking");
    } else if (act.kind === "insights") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      setMode("understanding");
      toast.success("Opened Graph Insights in sidebar");
    } else if (act.kind === "security") {
      setSidebarCollapsed(false);
      persistLayout({ sidebarCollapsed: false });
      setMode("incident");
      if (act.action === "sarif") {
        window.dispatchEvent(new CustomEvent("reposcope:export-sarif"));
        toast.success("Exporting OASIS SARIF 2.1.0 Report");
      } else {
        window.dispatchEvent(new CustomEvent("reposcope:open-security-tab"));
        toast.success("Switched to 6-Engine Security Suite");
      }
    } else if (act.kind === "view_mode") {
      const targetView = act.view === "mindmap" ? "mindmap" : "graph";
      setViewMode(targetView);
      toast.success(`Switched to ${targetView === "mindmap" ? "Mind Map" : "Architecture Graph"}`);
    } else if (act.kind === "harness") {
      setShowHarnessModal(true);
    } else if (act.kind === "scaffold") {
      void runScaffold();
    } else if (act.kind === "reverse_prompt") {
      void runReversePrompt(selectedNodeId, act.mode);
    }
  }, [runScaffold, runReversePrompt, selectedNodeId]);

  // ── Live graph (local mode) ───────────────────────────────────────────────
  //
  // The backend watches the repository and pushes a fresh `context` event
  // whenever it re-indexes. The payload has the SAME shape as the chat
  // stream's `context` event, so the existing handler renders it — there
  // is no second rendering path, which is why the live graph needed no
  // changes to the graph components.
  //
  // The stream is only opened in local mode. A repository cloned from
  // GitHub is a snapshot; there is nothing to watch.
  useEffect(() => {
    if (!isLocal) return;

    const controller = new AbortController();
    let closed = false;

    void streamLocalEvents(
      {
        onContext: (live) => {
          if (closed) return;
          setRawNodes(live.nodes ?? []);
          setRawEdges(live.edges ?? []);
          // The counts must move with the graph. The Repository card
          // shows the node and edge counts, and a live update that left
          // them stale would tell the user the graph had not changed —
          // while the canvas silently showed a different one.
          setRepoInfo((prev) =>
            prev
              ? {
                  ...prev,
                  node_count: live.node_count ?? prev.node_count,
                  edge_count: live.edge_count ?? prev.edge_count,
                }
              : prev,
          );
          const changed = live.changed?.length ?? 0;
          const removed = live.removed?.length ?? 0;
          setLiveUpdate(
            `live: ${changed} changed${removed ? `, ${removed} removed` : ""}` +
              (live.duration_ms ? ` in ${live.duration_ms.toFixed(0)} ms` : ""),
          );
        },
        onReady: () => {
          if (!closed) setLiveUpdate("watching for changes");
        },
        onError: (message) => {
          if (!closed) setLiveUpdate(message);
        },
      },
      controller.signal,
    ).then(() => {
      if (!closed) setLiveUpdate("live updates stopped");
    });

    return () => {
      closed = true;
      controller.abort();
    };
  }, [isLocal]);

  /**
   * A browser preview is a map, not a second backend. The chat panel
   * talks to the server's loaded repository, so leaving it open while the
   * header says "Verdict" would answer questions about RepoScope instead.
   * The same reason hides Track/Incident and Student Mode in the TopBar.
   */
  const previewActive = browserPreview !== null;

  return (
    <div className="relative flex flex-col h-screen w-screen overflow-hidden bg-bg-base">
      <Toasts />

      {/* Top bar — logo · load input/chip · modes · settings */}
      <TopBar
        repo={repo}
        mode={mode}
        onModeChange={setMode}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        debugMode={debugMode}
        onDebugToggle={() => setDebugMode((v) => !v)}
        studentMode={studentMode}
        onStudentModeToggle={() => setStudentMode((v) => {
          try { localStorage.setItem(STUDENT_MODE_KEY, v ? "0" : "1"); } catch { /* ignore */ }
          return !v;
        })}
        onShowShortcuts={() => setShowShortcuts(true)}
        loader={loader}
        onClearRepo={clearRepo}
        isLocal={isLocal}
        previewName={browserPreview?.name ?? null}
        onOpenEditorSettings={() => setShowEditorSettings(true)}
        onOpenHarness={() => setShowHarnessModal(true)}
        onToggleSidebar={() => {
          setSidebarCollapsed((v) => {
            const next = !v;
            persistLayout({ sidebarCollapsed: next });
            return next;
          });
        }}
      />

      {/* ── Body: two-column grid — fixed sidebar + main stack ── */}
      <div className="relative flex flex-1 min-h-0 z-10">
        {/* Mobile backdrop — tap to close the overlay sidebar */}
        {!sidebarCollapsed && (
          <div
            className="lg:hidden absolute inset-0 z-[35] bg-black/20"
            onClick={() => { setSidebarCollapsed(true); persistLayout({ sidebarCollapsed: true }); }}
            aria-hidden="true"
          />
        )}
        {/* Left sidebar */}
        {sidebarCollapsed ? (
          <div className="w-10 shrink-0">
            <PanelRail onExpand={() => { setSidebarCollapsed(false); persistLayout({ sidebarCollapsed: false }); }} />
          </div>
        ) : (
          <aside
            className="
              w-[300px] max-w-[85vw] shrink-0 overflow-y-auto overflow-x-hidden
              bg-bg-panel border-r-[1.5px] border-border-subtle
              max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:shadow-lg
            "
          >
            <LeftPanel
              onLoaded={handleLoaded}
              repoInfo={repoInfo}
              mode={mode}
              trackingData={tracking}
              contextInfo={contextInfo}
              rawNodes={rawNodes}
              loader={loader}
              studentMode={studentMode}
              onHighlightNode={setHighlightNode}
              onHighlightImpact={(t, d, tr) => {
                setImpactTarget(t);
                setImpactDirect(d);
                setImpactTransitive(tr);
              }}
              tourRequest={tourRequest}
              impactRequest={impactRequest}
              onTourState={setTourState}
              onShowShortcuts={() => setShowShortcuts(true)}
              onToggleDebug={() => setDebugMode((v) => !v)}
              onBrowserGraph={handleBrowserGraph}
              previewName={browserPreview?.name ?? null}
              onClose={() => { setSidebarCollapsed(true); persistLayout({ sidebarCollapsed: true }); }}
            />
          </aside>
        )}

        {/* Main area — graph on top, chat below (24px rhythm via paddings) */}
        <main ref={mainRef} className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Graph canvas panel. A browser preview has no server-backed
              chat, so the graph gets the full height instead of leaving a
              conversation pane that would answer about another repository. */}
          <section
            className={`w-full min-h-0 ${chatCollapsed || previewActive ? "flex-1" : "flex-[0_0_auto]"}`}
            style={chatCollapsed || previewActive ? undefined : { height: `${100 - chatHeightPct}%` }}
          >
            {viewMode === "mindmap" ? (
              <MindMapView
                key={repo ?? "none"}
                repo={repo}
                repoOwner={repoInfo?.owner}
                repoName={repoInfo?.repo}
                localRoot={localRoot}
                previewName={browserPreview?.name}
                onSwitchToGraph={() => setViewMode("graph")}
                onOpenInEditor={(path, line) => { void handleOpenInEditor(path, line ?? 1); }}
                impactTarget={impactTarget}
                impactDirect={impactDirect}
                impactTransitive={impactTransitive}
                focusNodeId={mindmapFocusNodeId}
              />
            ) : (
              <GraphCanvas
                rawNodes={rawNodes}
                rawEdges={rawEdges}
                onAskAbout={(msg) => { setPrefill(msg); setChatCollapsed(false); }}
                onAnalyzeImpact={(label) => setImpactRequest({ target: label, ts: Date.now() })}
                onStartTour={(label) => setTourRequest({ topic: label, ts: Date.now() })}
                repoTitle={repo ?? "Repository"}
                previewName={browserPreview?.name}
                onOpenInEditor={handleOpenInEditor}
                localRoot={localRoot}
                highlightNode={highlightNode}
                impactTarget={impactTarget}
                impactDirect={impactDirect}
                impactTransitive={impactTransitive}
                tourState={tourState}
                onReversePrompt={() => void runReversePrompt(selectedNodeId)}
                onScaffold={() => void runScaffold()}
                promptBusy={promptBusy}
                scaffoldBusy={scaffoldBusy}
                onSelectedNodeChange={setSelectedNodeId}
              />
            )}
          </section>

          {/* Divider — drag to resize */}
          {!chatCollapsed && (!previewActive || isFirebaseHybridConfigured()) && (
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize chat panel"
              onPointerDown={startChatResize}
              className="resize-handle-h shrink-0"
            />
          )}

          {/* Chat panel */}
          {!chatCollapsed && (!previewActive || isFirebaseHybridConfigured()) && (
            <section
              className="w-full min-h-0 flex-[0_0_auto] flex flex-col bg-bg-panel border-t-[1.5px] border-border-subtle"
              style={{ height: `${chatHeightPct}%` }}
            >
              <div className="px-4 py-2 border-b border-border-hairline shrink-0 flex items-center justify-between gap-2 bg-bg-panel">
                <div className="min-w-0 flex items-baseline gap-2">
                  <h2 className="label-caps !text-text-primary">AI Assistant</h2>
                  <p className="text-[11px] text-text-muted truncate hidden sm:block">
                    {previewActive
                      ? "In-browser WASM graph · On-device Gemini Nano / Hybrid AI"
                      : mode === "tracking"
                      ? "Track changes & PRs in real time"
                      : mode === "incident"
                      ? "Incident response & root-cause analysis"
                      : "Understand your codebase with natural language"}
                  </p>
                </div>
                <button
                  onClick={() => { setChatCollapsed(true); persistLayout({ chatCollapsed: true }); }}
                  title="Collapse chat panel (Ctrl+J)"
                  aria-label="Collapse chat panel"
                  className="btn-ghost w-6 h-6 !p-0 items-center justify-center shrink-0"
                >
                  <ChevronDown size={14} />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <ChatPanel
                  mode={mode}
                  repo={repo ?? browserPreview?.name ?? null}
                  disabled={!repo && !browserPreview}
                  previewName={browserPreview?.name ?? null}
                  rawNodes={rawNodes}
                  rawEdges={rawEdges}
                  onContext={handleContext}
                  onTracking={setTracking}
                  onToken={() => setTokenCount((c) => c + 1)}
                  onEvent={setLastEvent}
                  debugMode={debugMode}
                  prefillMessage={prefill}
                  onPrefillConsumed={() => setPrefill(undefined)}
                  onCitationClick={handleCitationClick}
                  onActionClick={handleChatAction}
                />
              </div>
            </section>
          )}

          {/* Collapsed chat rail — reopen from the bottom edge */}
          {chatCollapsed && (
            <button
              onClick={() => { setChatCollapsed(false); persistLayout({ chatCollapsed: false }); }}
              className="
                shrink-0 h-9 flex items-center justify-center gap-2
                bg-bg-panel border-t-[1.5px] border-border-subtle
                text-xs font-semibold text-text-secondary hover:bg-bg-panel-alt
                transition-colors
              "
              title="Expand chat panel (Ctrl+J)"
            >
              <MessageSquare size={13} className="text-accent-cyan" />
              AI Assistant
            </button>
          )}
        </main>
      </div>

      {/* Status bar */}
      <StatusBar
        repo={repo}
        repoInfo={repoInfo}
        lastEvent={lastEvent}
        tokenCount={tokenCount}
        liveUpdate={liveUpdate}
      />

      {/* Keyboard shortcuts cheat sheet */}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}

      {/* Editor settings — which editor, which workspace root, always ask */}
      {showEditorSettings && (
        <EditorSettings
          onClose={() => setShowEditorSettings(false)}
          onChange={setIdePrefs}
        />
      )}

      {/* Nine-agent harness configurator modal (Phase 3) */}
      {showHarnessModal && (
        <HarnessModal
          localRoot={localRoot}
          onClose={() => setShowHarnessModal(false)}
        />
      )}

      {/* Reverse Build Prompt modal */}
      <ReversePromptModal
        open={reversePrompt != null}
        prompt={reversePrompt ?? ""}
        onClose={() => setReversePrompt(null)}
        onScaffold={() => void runScaffold()}
        selectedNodeId={selectedNodeId}
      />

      {/* Scaffold modal */}
      <ScaffoldModal
        open={scaffold != null}
        scaffold={scaffold}
        onClose={() => setScaffold(null)}
      />
    </div>
  );
}
