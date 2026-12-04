import {
  callLocalForgePreviewApi,
  previewStorageKey,
  readPreviewRepoConfig,
  writePreviewRepoConfig,
  type PreviewFetchLike,
  type PreviewRepoConfig,
  type StorageLike,
} from "./surfaceRouter";

export const DEFAULT_DEMO_REPO = "https://github.com/adityapatel5912/RepoScope";

export interface ForgeViewContext {
  moduleKey: string;
  projectKey: string;
  issueKey: string;
  siteUrl?: string;
  accountId?: string;
  isPreviewFallback: boolean;
}

export interface ColdStartFields {
  wakingUp?: boolean;
  error?: string;
  status?: number;
}

export interface ProjectConfigResponse extends ColdStartFields {
  projectKey: string;
  repoUrl: string;
  defaultBranch: string;
  isDemoDefault: boolean;
}

export interface TopHub {
  id: string;
  label: string;
  type?: string;
  file?: string;
  pagerank?: number;
}

export interface ArchitectureOverview {
  available: boolean;
  reason?: string;
  root?: string | null;
  summary?: string;
  node_count: number;
  edge_count: number;
  layers?: Record<string, number>;
  top_hubs?: TopHub[];
  entry_points?: string[];
  entry_point_count?: number;
  reachable_within_depth?: number;
  max_depth?: number;
}

export interface HotspotFile {
  path: string;
  commits: number;
  lines_added: number;
  lines_deleted: number;
  churn_score: number;
  primary_author: string;
  last_modified?: string;
  hotspot_score: number;
  co_changes?: Array<[string, number]>;
}

export interface HotspotsReport {
  available: boolean;
  reason?: string;
  window_days: number;
  files: HotspotFile[];
  total_files: number;
}

export interface SecuritySummary {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  by_type?: Record<string, number>;
  by_engine?: Record<string, number>;
}

export interface OnboardingTierFile {
  path: string;
  label: string;
  role: string;
  in_degree: number;
  out_degree: number;
  scc_group?: string[];
  why: string;
}

export interface OnboardingTier {
  tier: number;
  name: string;
  subtitle?: string;
  description?: string;
  files: OnboardingTierFile[];
}

export interface OnboardingCurriculum {
  ok: boolean;
  total_tiers?: number;
  scc_count?: number;
  dag_edges?: number;
  tiers: OnboardingTier[];
}

export interface ProjectOverviewResponse extends ColdStartFields {
  ok?: boolean;
  projectKey: string;
  repoUrl: string;
  architecture?: ArchitectureOverview;
  hotspots?: HotspotsReport;
  security_summary?: SecuritySummary;
  onboarding?: OnboardingCurriculum;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  file?: string;
  line?: number;
  language?: string;
  pagerank?: number;
  key?: string;
  summary?: string;
  status?: string;
  issue_type?: string;
  project_key?: string;
  symbol_kind?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

export interface GraphResponse extends ColdStartFields {
  ok?: boolean;
  projectKey: string;
  repoUrl: string;
  mode: "graph" | "mindmap";
  nodes?: GraphNode[];
  edges?: GraphEdge[];
  graph_summary?: {
    node_count?: number;
    edge_count?: number;
    file_count?: number;
    symbol_count?: number;
    edge_types?: Record<string, number>;
  };
  tree?: Record<string, unknown>;
  source?: Record<string, unknown>;
}

export interface JiraCodeGraphResponse extends ColdStartFields {
  ok?: boolean;
  projectKey: string;
  repoUrl: string;
  issueCount?: number;
  nodes?: GraphNode[];
  edges?: GraphEdge[];
  summary?: {
    project_key?: string;
    jira_issues?: number;
    code_nodes?: number;
    total_nodes?: number;
    total_edges?: number;
    edge_counts?: Record<string, number>;
    linked_issues?: number;
    unlinked_issues?: number;
  };
}

export interface SecurityFinding {
  type?: string;
  kind?: string;
  engine?: string;
  severity: string;
  file: string;
  line: number;
  title?: string;
  detail: string;
  suggestion?: string;
  cwe?: string;
  patch_available?: boolean;
  patch_preview?: {
    ok?: boolean;
    diff?: string;
    explanation?: string;
  };
}

export interface SecurityScanResponse extends ColdStartFields {
  ok?: boolean;
  projectKey: string;
  repoUrl: string;
  include_taint?: boolean;
  total_flags?: number;
  summary?: SecuritySummary;
  flags?: SecurityFinding[];
}

export interface BlastRadiusNode {
  id: string;
  label: string;
  file?: string;
  type?: string;
  detail?: string;
}

export interface BlastRadiusHop {
  hop: number;
  label?: string;
  nodes: BlastRadiusNode[];
  edges?: GraphEdge[];
}

export interface BlastRadiusResult {
  target?: BlastRadiusNode;
  max_depth?: number;
  direct_impacts?: BlastRadiusNode[];
  transitive_impacts?: BlastRadiusNode[];
  hops?: BlastRadiusHop[];
  score_breakdown?: {
    direct_callers: number;
    transitive_callers: number;
    api_boundaries: number;
    test_gaps: number;
    raw_score: number;
    normalized_score: number;
  };
  api_boundaries?: BlastRadiusNode[];
  test_gaps?: BlastRadiusNode[];
  explanation_paths?: Array<{
    target: string;
    hop: number;
    path: string[];
    reason: string;
  }>;
  risk_score: number;
  risk_level: string;
  suggested_tests?: string[];
  total_impacted: number;
}

export interface IssueImpactResponse extends ColdStartFields {
  ok?: boolean;
  projectKey: string;
  issueKey: string;
  issueSummary?: string;
  repoUrl: string;
  matched_target: string | null;
  candidate_files: string[];
  blast_radius: BlastRadiusResult | null;
  security_flags: SecurityFinding[];
  impacted_files: string[];
  narrative?: string | null;
}

export interface CreateSubtaskResponse {
  ok: boolean;
  id?: string;
  key?: string;
  status?: number;
  error?: string;
}

export interface PostCommentResponse {
  ok: boolean;
  id?: string;
  issueKey?: string;
  status?: number;
  error?: string;
}

let cachedIsPreview: boolean | null = null;
const previewMemoryConfig = new Map<string, { repoUrl: string; defaultBranch: string }>();

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore SecurityError when accessing window.localStorage.
  }
  return null;
}

function getPreviewConfig(projectKey?: string): PreviewRepoConfig {
  const key = previewStorageKey(projectKey);
  const stored = readPreviewRepoConfig(getBrowserStorage(), projectKey, DEFAULT_DEMO_REPO);
  if (!stored.isDemoDefault) {
    return stored;
  }
  const inMemory = previewMemoryConfig.get(key);
  if (inMemory) {
    return {
      repoUrl: inMemory.repoUrl,
      defaultBranch: inMemory.defaultBranch,
      isDemoDefault: false,
    };
  }
  return stored;
}

function savePreviewConfig(
  projectKey: string | undefined,
  input: { repoUrl?: string; defaultBranch?: string },
): PreviewRepoConfig {
  const key = previewStorageKey(projectKey);
  const saved = writePreviewRepoConfig(getBrowserStorage(), projectKey, input, DEFAULT_DEMO_REPO);
  previewMemoryConfig.set(key, {
    repoUrl: saved.repoUrl,
    defaultBranch: saved.defaultBranch,
  });
  return saved;
}

function resolvePreviewRepoUrl(explicitRepoUrl?: string, projectKey?: string): string {
  const trimmed = (explicitRepoUrl || "").trim();
  if (trimmed) {
    return trimmed;
  }
  return getPreviewConfig(projectKey).repoUrl;
}

function isOutsideForgeIframe(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  if (cachedIsPreview !== null) {
    return cachedIsPreview;
  }
  try {
    return window.self === window.top && !window.location.ancestorOrigins?.length;
  } catch {
    return false;
  }
}

export function isWakingUpResponse(payload: unknown): boolean {
  return Boolean(payload && typeof payload === "object" && (payload as ColdStartFields).wakingUp);
}

type ForgeBridgeModule = typeof import("@forge/bridge");
let forgeBridgePromise: Promise<ForgeBridgeModule> | null = null;

function loadForgeBridge(): Promise<ForgeBridgeModule> {
  if (!forgeBridgePromise) {
    forgeBridgePromise = import("@forge/bridge");
  }
  return forgeBridgePromise;
}

/**
 * Fetches Forge Custom UI context (`moduleKey`, `projectKey`, `issueKey`), falling back
 * to a local preview context only when running outside an Atlassian Forge iframe.
 */
export async function getForgeContext(): Promise<ForgeViewContext> {
  if (!isOutsideForgeIframe()) {
    try {
      const { view } = await loadForgeBridge();
      const raw = (await view.getContext()) as unknown as Record<string, unknown>;
      const ext = (raw?.extension ?? {}) as Record<string, unknown>;
      const project = (ext.project ?? {}) as Record<string, unknown>;
      const issue = (ext.issue ?? {}) as Record<string, unknown>;
      const moduleKey =
        (typeof raw?.moduleKey === "string" && raw.moduleKey) ||
        (typeof ext.type === "string" && ext.type) ||
        "reposcope-project-page";
      const issueKey = typeof issue.key === "string" ? issue.key : "";
      const projectKey =
        (typeof project.key === "string" && project.key) ||
        (issueKey.includes("-") ? issueKey.split("-")[0] : "PROJ");

      cachedIsPreview = false;
      return {
        moduleKey,
        projectKey,
        issueKey,
        siteUrl: typeof raw?.siteUrl === "string" ? raw.siteUrl : undefined,
        accountId: typeof raw?.accountId === "string" ? raw.accountId : undefined,
        isPreviewFallback: false,
      };
    } catch {
      // Fall through to local preview context when bridge cannot initialize.
    }
  }

  cachedIsPreview = true;
  const params =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const surfaceParam = params?.get("surface") ?? "project";
  const moduleMap: Record<string, string> = {
    project: "reposcope-project-page",
    issue: "reposcope-issue-panel",
    macro: "reposcope-arch-macro",
  };
  return {
    moduleKey: moduleMap[surfaceParam] ?? "reposcope-project-page",
    projectKey: params?.get("projectKey") || "PROJ",
    issueKey: params?.get("issueKey") || "PROJ-42",
    isPreviewFallback: true,
  };
}

async function callResolver<T>(
  name: string,
  payload: Record<string, unknown>,
  previewAction: () => T | Promise<T>,
): Promise<T> {
  if (isOutsideForgeIframe()) {
    return await previewAction();
  }
  const { invoke } = await loadForgeBridge();
  return (await invoke(name, payload)) as T;
}

async function fetchLocalPreviewOrFallback<T>(
  endpoint: string,
  body: Record<string, unknown>,
  mergeSuccess: (data: Record<string, unknown>) => T,
  makeBadRequest: (status: number, error: string) => T,
  previewFallback: () => T,
): Promise<T> {
  if (typeof fetch !== "function") {
    return previewFallback();
  }

  const fetchAdapter: PreviewFetchLike = (url, init) => fetch(url, init);
  const outcome = await callLocalForgePreviewApi<Record<string, unknown>>(
    fetchAdapter,
    endpoint,
    body,
  );

  if (outcome.kind === "ok") {
    return mergeSuccess(outcome.data);
  }
  if (outcome.kind === "error") {
    return makeBadRequest(outcome.status, outcome.error);
  }
  return previewFallback();
}

function buildPreviewJiraIssues(projectKey: string): Array<Record<string, unknown>> {
  return [
    {
      key: `${projectKey}-1`,
      summary: "Harden auth verification and 3-hop blast radius pipeline",
      description:
        "Audit verify_forge_token in backend/forge_auth.py along with main.py, app.py, and src/index.ts entrypoints.",
      status: "In Progress",
      issue_type: "Story",
      parent_key: null,
      links: [{ type: "blocks", target_key: `${projectKey}-42` }],
    },
    {
      key: `${projectKey}-42`,
      summary: "Refactor compute_blast_radius in impact_analyzer.py",
      description:
        "Review reverse-BFS traversal in backend/impact_analyzer.py and backend/graph_utils.py for downstream impact scoring.",
      status: "In Progress",
      issue_type: "Task",
      parent_key: `${projectKey}-1`,
      links: [{ type: "relates_to", target_key: `${projectKey}-43` }],
    },
    {
      key: `${projectKey}-43`,
      summary: "Tighten cross-file taint & injection checks in security_scanner.py",
      description:
        "Verify taint sinks across backend/security_scanner.py and backend/taint.py before release.",
      status: "To Do",
      issue_type: "Sub-task",
      parent_key: `${projectKey}-42`,
      links: [],
    },
    {
      key: `${projectKey}-44`,
      summary: "Validate /api/forge/* router contracts and FastAPI endpoints",
      description:
        "Check backend/api/routers/forge.py, fastapi/applications.py, routing.py, and forge-app/src/index.ts handlers.",
      status: "In Review",
      issue_type: "Bug",
      parent_key: `${projectKey}-1`,
      links: [],
    },
    {
      key: `${projectKey}-45`,
      summary: "Document Forge bridge & project config persistence",
      description:
        "Keep forge-app/src/remote.ts, forge-app/ui/src/bridge.ts, package.json, and README.md synchronized.",
      status: "To Do",
      issue_type: "Task",
      parent_key: null,
      links: [{ type: "relates_to", target_key: `${projectKey}-44` }],
    },
  ];
}

// ── Local Browser Preview Fixtures (only used outside Forge iframe) ─────────

function previewProjectOverview(repoUrl: string, projectKey: string): ProjectOverviewResponse {
  return {
    ok: true,
    projectKey,
    repoUrl,
    architecture: {
      available: true,
      node_count: 14,
      edge_count: 18,
      entry_point_count: 2,
      layers: { api: 4, core: 6, infra: 4 },
      top_hubs: [
        { id: "file:backend/graph_utils.py", label: "backend/graph_utils.py", pagerank: 0.24 },
        { id: "file:backend/api/routers/forge.py", label: "backend/api/routers/forge.py", pagerank: 0.19 },
        { id: "file:backend/impact_analyzer.py", label: "backend/impact_analyzer.py", pagerank: 0.15 },
      ],
    },
    hotspots: {
      available: true,
      window_days: 90,
      total_files: 3,
      files: [
        {
          path: "backend/api/routers/forge.py",
          commits: 18,
          lines_added: 640,
          lines_deleted: 92,
          churn_score: 91,
          primary_author: "aditya",
          hotspot_score: 0.89,
          co_changes: [["backend/impact_analyzer.py", 6]],
        },
        {
          path: "backend/security_scanner.py",
          commits: 11,
          lines_added: 320,
          lines_deleted: 44,
          churn_score: 47,
          primary_author: "aditya",
          hotspot_score: 0.64,
          co_changes: [["backend/taint.py", 4]],
        },
      ],
    },
    security_summary: {
      total: 2,
      critical: 0,
      high: 1,
      medium: 1,
      low: 0,
      by_engine: {
        cross_file_taint: 1,
        secrets_entropy: 0,
        dependency_cve: 0,
        injection_sinks: 1,
        insecure_config: 0,
        auth_bypass: 0,
      },
    },
    onboarding: {
      ok: true,
      total_tiers: 3,
      scc_count: 0,
      dag_edges: 12,
      tiers: [
        {
          tier: 1,
          name: "Foundations & Primitives",
          description: "Zero internal imports; safe starting point for newcomers.",
          files: [
            {
              path: "backend/graph_utils.py",
              label: "graph_utils.py",
              role: "Foundations & Primitives",
              in_degree: 6,
              out_degree: 0,
              why: "Core BFS and adjacency builder consumed by all analysis modules.",
            },
          ],
        },
        {
          tier: 2,
          name: "Core Analysis Engines",
          description: "Graph blast radius and security analysis engines.",
          files: [
            {
              path: "backend/impact_analyzer.py",
              label: "impact_analyzer.py",
              role: "Core Analysis Engines",
              in_degree: 3,
              out_degree: 2,
              why: "Computes 3-hop reverse-BFS blast radius and risk scoring.",
            },
          ],
        },
        {
          tier: 3,
          name: "Application Boundary",
          description: "HTTP routers and Forge entrypoints.",
          files: [
            {
              path: "backend/api/routers/forge.py",
              label: "forge.py",
              role: "Application Boundary",
              in_degree: 1,
              out_degree: 5,
              why: "Exposes /api/forge/* REST & Rovo MCP dispatch endpoints.",
            },
          ],
        },
      ],
    },
  };
}

function previewGraph(repoUrl: string, projectKey: string): GraphResponse {
  return {
    ok: true,
    projectKey,
    repoUrl,
    mode: "graph",
    nodes: [
      { id: "file:backend/graph_utils.py", label: "backend/graph_utils.py", type: "file", file: "backend/graph_utils.py" },
      { id: "file:backend/impact_analyzer.py", label: "backend/impact_analyzer.py", type: "file", file: "backend/impact_analyzer.py" },
      { id: "file:backend/security_scanner.py", label: "backend/security_scanner.py", type: "file", file: "backend/security_scanner.py" },
      { id: "file:backend/api/routers/forge.py", label: "backend/api/routers/forge.py", type: "file", file: "backend/api/routers/forge.py" },
    ],
    edges: [
      { source: "file:backend/impact_analyzer.py", target: "file:backend/graph_utils.py", type: "imports" },
      { source: "file:backend/api/routers/forge.py", target: "file:backend/impact_analyzer.py", type: "imports" },
      { source: "file:backend/api/routers/forge.py", target: "file:backend/security_scanner.py", type: "imports" },
    ],
  };
}

function previewJiraGraph(repoUrl: string, projectKey: string): JiraCodeGraphResponse {
  return {
    ok: true,
    projectKey,
    repoUrl,
    issueCount: 2,
    nodes: [
      {
        id: `jira:${projectKey}-1`,
        type: "jira_issue",
        label: `${projectKey}-1`,
        key: `${projectKey}-1`,
        summary: "Harden auth verification and 3-hop blast radius",
        status: "In Progress",
        issue_type: "Story",
      },
      {
        id: `jira:${projectKey}-42`,
        type: "jira_issue",
        label: `${projectKey}-42`,
        key: `${projectKey}-42`,
        summary: "Refactor compute_blast_radius in impact_analyzer.py",
        status: "To Do",
        issue_type: "Task",
      },
      { id: "file:backend/impact_analyzer.py", type: "file", label: "backend/impact_analyzer.py", file: "backend/impact_analyzer.py" },
      { id: "file:backend/api/routers/forge.py", type: "file", label: "backend/api/routers/forge.py", file: "backend/api/routers/forge.py" },
    ],
    edges: [
      { source: `jira:${projectKey}-1`, target: `jira:${projectKey}-42`, type: "parent_of" },
      { source: `jira:${projectKey}-1`, target: `jira:${projectKey}-42`, type: "blocks" },
      { source: `jira:${projectKey}-42`, target: "file:backend/impact_analyzer.py", type: "touches" },
      { source: "file:backend/api/routers/forge.py", target: "file:backend/impact_analyzer.py", type: "imports" },
    ],
    summary: {
      project_key: projectKey,
      jira_issues: 2,
      code_nodes: 2,
      total_nodes: 4,
      total_edges: 4,
      linked_issues: 1,
      unlinked_issues: 1,
    },
  };
}

// ── Typed Resolver Functions (9 Forge Resolvers) ────────────────────────────

export async function getProjectConfig(projectKey?: string): Promise<ProjectConfigResponse> {
  return callResolver<ProjectConfigResponse>(
    "getProjectConfig",
    projectKey ? { projectKey } : {},
    () => {
      const resolvedKey = (projectKey || "").trim() || "PROJ";
      const cfg = getPreviewConfig(resolvedKey);
      return {
        projectKey: resolvedKey,
        repoUrl: cfg.repoUrl,
        defaultBranch: cfg.defaultBranch,
        isDemoDefault: cfg.isDemoDefault,
      };
    },
  );
}

export async function saveProjectConfig(input: {
  projectKey?: string;
  repoUrl: string;
  defaultBranch?: string;
}): Promise<ProjectConfigResponse> {
  return callResolver<ProjectConfigResponse>(
    "saveProjectConfig",
    input,
    () => {
      const resolvedKey = (input.projectKey || "").trim() || "PROJ";
      const saved = savePreviewConfig(resolvedKey, {
        repoUrl: input.repoUrl,
        defaultBranch: input.defaultBranch,
      });
      return {
        projectKey: resolvedKey,
        repoUrl: saved.repoUrl,
        defaultBranch: saved.defaultBranch,
        isDemoDefault: saved.isDemoDefault,
      };
    },
  );
}

export async function getProjectOverview(input: {
  projectKey?: string;
  repoUrl?: string;
  forceRefresh?: boolean;
}): Promise<ProjectOverviewResponse> {
  return callResolver<ProjectOverviewResponse>(
    "getProjectOverview",
    input,
    () => {
      const projectKey = (input.projectKey || "").trim() || "PROJ";
      const repoUrl = resolvePreviewRepoUrl(input.repoUrl, projectKey);
      return fetchLocalPreviewOrFallback<ProjectOverviewResponse>(
        "/api/forge/project/overview",
        {
          repo_url: repoUrl,
          force_refresh: Boolean(input.forceRefresh),
        },
        (data) => ({
          ...(data as Partial<ProjectOverviewResponse>),
          ok: typeof data.ok === "boolean" ? data.ok : true,
          projectKey,
          repoUrl:
            typeof data.repo_url === "string" && data.repo_url ? data.repo_url : repoUrl,
        }),
        (status, error) => ({
          ok: false,
          wakingUp: false,
          status,
          error,
          projectKey,
          repoUrl,
        }),
        () => previewProjectOverview(repoUrl, projectKey),
      );
    },
  );
}

export async function getIssueImpact(input: {
  issueKey?: string;
  projectKey?: string;
  repoUrl?: string;
  targetFile?: string | null;
  issueSummary?: string;
  issueDescription?: string;
}): Promise<IssueImpactResponse> {
  return callResolver<IssueImpactResponse>(
    "getIssueImpact",
    input,
    () => {
      const projectKey = (input.projectKey || "").trim() || "PROJ";
      const issueKey = (input.issueKey || "").trim() || `${projectKey}-42`;
      const repoUrl = resolvePreviewRepoUrl(input.repoUrl, projectKey);
      const issueSummary =
        (input.issueSummary ?? "").trim() ||
        "Refactor compute_blast_radius in impact_analyzer.py";
      const issueDescription =
        (input.issueDescription ?? "").trim() ||
        "Audit 3-hop reverse-BFS blast radius and downstream API boundaries for compute_blast_radius in backend/impact_analyzer.py and backend/api/routers/forge.py.";
      const target = input.targetFile || "backend/impact_analyzer.py";

      return fetchLocalPreviewOrFallback<IssueImpactResponse>(
        "/api/forge/issue/impact",
        {
          repo_url: repoUrl,
          issue_summary: issueSummary,
          issue_description: issueDescription,
          ...(input.targetFile ? { target_file: input.targetFile } : {}),
        },
        (data) => ({
          matched_target: null,
          candidate_files: [],
          blast_radius: null,
          security_flags: [],
          impacted_files: [],
          ...(data as Partial<IssueImpactResponse>),
          ok: typeof data.ok === "boolean" ? data.ok : true,
          projectKey,
          issueKey,
          issueSummary,
          repoUrl:
            typeof data.repo_url === "string" && data.repo_url ? data.repo_url : repoUrl,
        }),
        (status, error) => ({
          ok: false,
          wakingUp: false,
          status,
          error,
          projectKey,
          issueKey,
          issueSummary,
          repoUrl,
          matched_target: null,
          candidate_files: [],
          blast_radius: null,
          security_flags: [],
          impacted_files: [],
          narrative: null,
        }),
        () => ({
          ok: true,
          projectKey,
          issueKey,
          issueSummary,
          repoUrl,
          matched_target: `file:${target}`,
          candidate_files: [
            "backend/impact_analyzer.py",
            "backend/api/routers/forge.py",
            "backend/graph_utils.py",
          ],
          blast_radius: {
            target: { id: `file:${target}`, label: target, file: target, type: "file" },
            risk_score: 7,
            risk_level: "high",
            total_impacted: 3,
            hops: [
              {
                hop: 1,
                label: "Direct Impacts (Hop 1)",
                nodes: [
                  {
                    id: "file:backend/api/routers/forge.py",
                    label: "forge.py",
                    file: "backend/api/routers/forge.py",
                    type: "file",
                  },
                ],
              },
              {
                hop: 2,
                label: "Secondary Dependents (Hop 2)",
                nodes: [
                  {
                    id: "file:backend/api/__init__.py",
                    label: "__init__.py",
                    file: "backend/api/__init__.py",
                    type: "file",
                  },
                ],
              },
              {
                hop: 3,
                label: "Deep Transitive (Hop 3)",
                nodes: [
                  {
                    id: "file:backend/main.py",
                    label: "main.py",
                    file: "backend/main.py",
                    type: "file",
                  },
                ],
              },
            ],
            api_boundaries: [
              {
                id: "file:backend/api/routers/forge.py",
                label: "/api/forge/issue/impact",
                file: "backend/api/routers/forge.py",
                type: "api_boundary",
              },
            ],
            test_gaps: [],
            suggested_tests: ["backend/tests/test_forge_router.py"],
            score_breakdown: {
              direct_callers: 1,
              transitive_callers: 2,
              api_boundaries: 1,
              test_gaps: 0,
              raw_score: 10,
              normalized_score: 7,
            },
          },
          security_flags: [
            {
              type: "TAINT",
              engine: "cross_file_taint",
              severity: "medium",
              file: "backend/api/routers/forge.py",
              line: 731,
              cwe: "CWE-20",
              detail: "Validate repo_url scheme before invoking subprocess git clone.",
              suggestion: "Ensure forge_repo_pool enforces HTTPS GitHub/Bitbucket allowlist.",
            },
          ],
          impacted_files: [target, "backend/api/routers/forge.py", "backend/main.py"],
          narrative:
            "Changing impact_analyzer.py directly impacts /api/forge/* endpoints and main.py.",
        }),
      );
    },
  );
}

export async function getGraph(input: {
  projectKey?: string;
  repoUrl?: string;
  mode?: "graph" | "mindmap";
  includeSymbols?: boolean;
  maxNodes?: number;
}): Promise<GraphResponse> {
  return callResolver<GraphResponse>(
    "getGraph",
    input,
    () => {
      const projectKey = (input.projectKey || "").trim() || "PROJ";
      const repoUrl = resolvePreviewRepoUrl(input.repoUrl, projectKey);
      const mode: "graph" | "mindmap" = input.mode === "mindmap" ? "mindmap" : "graph";

      return fetchLocalPreviewOrFallback<GraphResponse>(
        "/api/forge/graph",
        {
          repo_url: repoUrl,
          mode,
          include_symbols: input.includeSymbols !== false,
          ...(typeof input.maxNodes === "number" ? { max_nodes: input.maxNodes } : {}),
        },
        (data) => ({
          ...(data as Partial<GraphResponse>),
          ok: typeof data.ok === "boolean" ? data.ok : true,
          projectKey,
          repoUrl:
            typeof data.repo_url === "string" && data.repo_url ? data.repo_url : repoUrl,
          mode: data.mode === "mindmap" ? "mindmap" : "graph",
        }),
        (status, error) => ({
          ok: false,
          wakingUp: false,
          status,
          error,
          projectKey,
          repoUrl,
          mode,
        }),
        () => previewGraph(repoUrl, projectKey),
      );
    },
  );
}

export async function getJiraCodeGraph(input: {
  projectKey?: string;
  repoUrl?: string;
}): Promise<JiraCodeGraphResponse> {
  return callResolver<JiraCodeGraphResponse>(
    "getJiraCodeGraph",
    input,
    () => {
      const projectKey = (input.projectKey || "").trim() || "PROJ";
      const repoUrl = resolvePreviewRepoUrl(input.repoUrl, projectKey);
      const sampleIssues = buildPreviewJiraIssues(projectKey);

      return fetchLocalPreviewOrFallback<JiraCodeGraphResponse>(
        "/api/forge/jira/graph",
        {
          repo_url: repoUrl,
          project_key: projectKey,
          issues: sampleIssues,
        },
        (data) => ({
          ...(data as Partial<JiraCodeGraphResponse>),
          ok: typeof data.ok === "boolean" ? data.ok : true,
          projectKey,
          repoUrl:
            typeof data.repo_url === "string" && data.repo_url ? data.repo_url : repoUrl,
          issueCount: sampleIssues.length,
        }),
        (status, error) => ({
          ok: false,
          wakingUp: false,
          status,
          error,
          projectKey,
          repoUrl,
          issueCount: sampleIssues.length,
        }),
        () => previewJiraGraph(repoUrl, projectKey),
      );
    },
  );
}

export async function getSecurityScan(input: {
  projectKey?: string;
  repoUrl?: string;
  includeTaint?: boolean;
}): Promise<SecurityScanResponse> {
  return callResolver<SecurityScanResponse>(
    "getSecurityScan",
    input,
    () => {
      const projectKey = (input.projectKey || "").trim() || "PROJ";
      const repoUrl = resolvePreviewRepoUrl(input.repoUrl, projectKey);
      const includeTaint = input.includeTaint !== false;

      return fetchLocalPreviewOrFallback<SecurityScanResponse>(
        "/api/forge/security",
        {
          repo_url: repoUrl,
          include_taint: includeTaint,
        },
        (data) => ({
          ...(data as Partial<SecurityScanResponse>),
          ok: typeof data.ok === "boolean" ? data.ok : true,
          projectKey,
          repoUrl:
            typeof data.repo_url === "string" && data.repo_url ? data.repo_url : repoUrl,
          include_taint:
            typeof data.include_taint === "boolean" ? data.include_taint : includeTaint,
        }),
        (status, error) => ({
          ok: false,
          wakingUp: false,
          status,
          error,
          projectKey,
          repoUrl,
          include_taint: includeTaint,
        }),
        () => ({
          ok: true,
          projectKey,
          repoUrl,
          include_taint: includeTaint,
          total_flags: 1,
          summary: {
            total: 1,
            critical: 0,
            high: 1,
            medium: 0,
            low: 0,
            by_engine: {
              cross_file_taint: 0,
              secrets_entropy: 0,
              dependency_cve: 0,
              injection_sinks: 1,
              insecure_config: 0,
              auth_bypass: 0,
            },
          },
          flags: [
            {
              type: "INJECTION",
              engine: "injection_sinks",
              severity: "high",
              file: "backend/sample.py",
              line: 42,
              cwe: "CWE-89",
              detail: "Dynamic SQL string interpolation detected.",
              suggestion: "Use parameterized SQL bindings instead of f-strings.",
              patch_preview: {
                ok: true,
                explanation: "Replace string interpolation with parameterized query.",
                diff: "--- a/backend/sample.py\n+++ b/backend/sample.py\n@@ -40,3 +40,3 @@\n-cursor.execute(f\"SELECT * FROM users WHERE id = {user_id}\")\n+cursor.execute(\"SELECT * FROM users WHERE id = %s\", (user_id,))",
              },
            },
          ],
        }),
      );
    },
  );
}

export async function createSecuritySubtask(input: {
  parentKey: string;
  finding: SecurityFinding;
}): Promise<CreateSubtaskResponse> {
  return callResolver<CreateSubtaskResponse>(
    "createSecuritySubtask",
    input,
    () => ({
      ok: true,
      id: "10099",
      key: `${input.parentKey.split("-")[0] || "PROJ"}-99`,
    }),
  );
}

export async function postIssueImpactComment(input: {
  issueKey: string;
  impact: Partial<IssueImpactResponse>;
}): Promise<PostCommentResponse> {
  return callResolver<PostCommentResponse>(
    "postIssueImpactComment",
    input,
    () => ({
      ok: true,
      id: "20088",
      issueKey: input.issueKey,
    }),
  );
}
