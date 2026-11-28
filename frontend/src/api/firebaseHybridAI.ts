/**
 * firebaseHybridAI.ts
 * Firebase AI Logic Hybrid Inference wrapper for RepoScope (#BuildHybridAI 2026).
 *
 * Combines RepoScope's AST + PageRank graph compression (~99.8% token reduction)
 * with Firebase AI Logic (`PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`)
 * so Chrome Gemini Nano runs locally with 0 external AI bytes whenever ready,
 * and seamlessly falls back to Cloud Gemini via GoogleAIBackend otherwise.
 */

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
} from "firebase/ai";
import { fetchAndActivate, getRemoteConfig, getString } from "firebase/remote-config";
import { getRepoMap, type RepoMapResponse } from "./analysis";
import { verifyCitation, type CitationItem } from "./client";

export type HybridPreference = "auto" | "on_device" | "cloud";
export type NanoAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "unsupported";

export interface HybridTelemetry {
  routeUsed: "on-device" | "cloud-fallback" | "cloud-forced";
  modeRequested: (typeof InferenceMode)[keyof typeof InferenceMode];
  modelName: string;
  nanoStatus: NanoAvailability;
  latencyMs: number;
  compressedTokens: number;
  rawRepoTokens: number;
  reductionPct: number;
  externalBytesUploaded: number;
  fallbackReason?: string;
}

export const HYBRID_CHANGE_EVENT = "reposcope:hybrid-config-changed";

const HYBRID_MODE_STORAGE_KEY = "rs-hybrid-mode";
const AI_ROUTE_STORAGE_KEY = "rs-ai-route";

declare global {
  interface Window {
    FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean;
  }
  const LanguageModel:
    | {
        availability?: (opts?: unknown) => Promise<string>;
      }
    | undefined;
}

function getFirebaseConfig() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "",
  };
}

export function isFirebaseHybridConfigured(): boolean {
  const cfg = getFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

let cachedApp: FirebaseApp | null = null;
let appCheckInitialized = false;
let cachedCloudModel: string | null = null;

function ensureFirebaseApp(): FirebaseApp {
  if (!isFirebaseHybridConfigured()) {
    throw new Error(
      "Firebase AI Logic is not configured (missing VITE_FIREBASE_* env vars)."
    );
  }
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(getFirebaseConfig());
  }
  if (!appCheckInitialized) {
    appCheckInitialized = true;
    const debugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;
    const siteKey = import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY;
    const isLocalhost =
      typeof window !== "undefined" &&
      /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    if (debugToken && isLocalhost && typeof self !== "undefined") {
      (self as unknown as Window).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }
    if ((debugToken && isLocalhost) || siteKey) {
      try {
        initializeAppCheck(cachedApp, {
          provider:
            debugToken && isLocalhost
              ? new CustomProvider({
                  getToken: async () => ({
                    token: String(debugToken),
                    expireTimeMillis: Date.now() + 3_600_000,
                  }),
                })
              : new ReCaptchaEnterpriseProvider(siteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch {
        // App Check initialization is non-fatal in local/test runs
      }
    }
  }
  return cachedApp;
}

export async function getActiveCloudModel(): Promise<string> {
  if (cachedCloudModel) return cachedCloudModel;
  const fallback =
    import.meta.env.VITE_FIREBASE_HYBRID_CLOUD_MODEL || "gemini-3.5-flash-lite";
  try {
    const app = ensureFirebaseApp();
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = 3_600_000;
    rc.defaultConfig = { hybrid_cloud_model: fallback };
    await Promise.race([
      fetchAndActivate(rc),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
    const remoteModel = getString(rc, "hybrid_cloud_model").trim();
    const resolved = remoteModel || fallback;
    cachedCloudModel = resolved;
    return resolved;
  } catch {
    cachedCloudModel = fallback;
    return fallback;
  }
}

export async function probeChromeNano(): Promise<NanoAvailability> {
  try {
    if (
      typeof LanguageModel !== "undefined" &&
      typeof LanguageModel.availability === "function"
    ) {
      const status = await LanguageModel.availability({
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      });
      if (
        status === "available" ||
        status === "downloadable" ||
        status === "downloading" ||
        status === "unavailable"
      ) {
        return status;
      }
    }
  } catch {
    return "unavailable";
  }
  return "unsupported";
}

export function getHybridPreference(): HybridPreference {
  try {
    const raw = localStorage.getItem(HYBRID_MODE_STORAGE_KEY);
    if (raw === "on_device" || raw === "cloud" || raw === "auto") return raw;
  } catch {
    /* ignore storage failures */
  }
  return "auto";
}

export function setHybridPreference(pref: HybridPreference): void {
  try {
    localStorage.setItem(HYBRID_MODE_STORAGE_KEY, pref);
  } catch {
    /* ignore storage failures */
  }
  window.dispatchEvent(new CustomEvent(HYBRID_CHANGE_EVENT, { detail: { pref } }));
}

export function getStoredAiRoute(): "hybrid" | "backend" | null {
  try {
    const raw = sessionStorage.getItem(AI_ROUTE_STORAGE_KEY);
    if (raw === "hybrid" || raw === "backend") return raw;
  } catch {
    /* ignore */
  }
  return null;
}

export function setStoredAiRoute(route: "hybrid" | "backend"): void {
  try {
    sessionStorage.setItem(AI_ROUTE_STORAGE_KEY, route);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(HYBRID_CHANGE_EVENT, { detail: { route } }));
}

export function shouldUseFirebaseHybrid(qaMode = false): boolean {
  if (!isFirebaseHybridConfigured()) return false;
  const explicit = getStoredAiRoute();
  if (explicit === "hybrid") return true;
  if (explicit === "backend") return false;
  if (qaMode) return false;
  try {
    if (sessionStorage.getItem("rs-ai-key")) return false;
  } catch {
    /* ignore */
  }
  return true;
}

function toInferenceMode(pref: HybridPreference) {
  switch (pref) {
    case "on_device":
      return InferenceMode.ONLY_ON_DEVICE;
    case "cloud":
      return InferenceMode.ONLY_IN_CLOUD;
    case "auto":
    default:
      return InferenceMode.PREFER_ON_DEVICE;
  }
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

async function collectCitationsFromReply(reply: string): Promise<CitationItem[]> {
  const matches = reply.match(/[\w./@-]+\.[A-Za-z0-9]+(?::\d+)?/g) ?? [];
  const unique = Array.from(new Set(matches)).slice(0, 6);
  const items: CitationItem[] = [];
  await Promise.all(
    unique.map(async (raw) => {
      const [filePath, lineStr] = raw.split(":");
      const lineNum = lineStr ? parseInt(lineStr, 10) : undefined;
      try {
        const verified = await verifyCitation(
          filePath,
          Number.isFinite(lineNum) ? lineNum : undefined,
          undefined,
          raw
        );
        items.push(verified);
      } catch {
        /* non-fatal verification skip */
      }
    })
  );
  return items;
}

export interface HybridGenerationHandlers {
  onToken?: (chunkText: string) => void;
  signal?: AbortSignal;
  preference?: HybridPreference;
  skipCitationVerify?: boolean;
}

export interface HybridGenerationResult {
  text: string;
  telemetry: HybridTelemetry;
  citations: CitationItem[];
}

export async function runHybridPrompt(
  prompt: string,
  compressionStats?: {
    compressedTokens?: number;
    rawRepoTokens?: number;
    reductionPct?: number;
  },
  handlers: HybridGenerationHandlers = {}
): Promise<HybridGenerationResult> {
  const started = performance.now();
  const pref = handlers.preference ?? getHybridPreference();
  const modeRequested = toInferenceMode(pref);
  const nanoStatus = await probeChromeNano();
  const cloudModelName = await getActiveCloudModel();
  const compressedTokens =
    compressionStats?.compressedTokens ?? estimateTokens(prompt);
  const rawRepoTokens =
    compressionStats?.rawRepoTokens ?? compressedTokens;
  const reductionPct =
    compressionStats?.reductionPct ??
    (rawRepoTokens > compressedTokens
      ? Number((((rawRepoTokens - compressedTokens) / rawRepoTokens) * 100).toFixed(1))
      : 0);

  const app = ensureFirebaseApp();
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const model = getGenerativeModel(ai, {
    mode: modeRequested,
    onDeviceParams: {
      createOptions: {
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      },
    },
    inCloudParams: {
      model: cloudModelName,
    },
  });

  const streamResult = await model.generateContentStream(
    prompt,
    handlers.signal ? { signal: handlers.signal } : undefined
  );

  let fullText = "";
  let observedSource: InferenceSource | undefined;

  for await (const chunk of streamResult.stream) {
    if (chunk.inferenceSource) {
      observedSource = chunk.inferenceSource;
    }
    const piece = chunk.text();
    if (piece) {
      fullText += piece;
      handlers.onToken?.(piece);
    }
  }

  try {
    const finalResp = await streamResult.response;
    if (finalResp.inferenceSource) {
      observedSource = finalResp.inferenceSource;
    }
    if (!fullText) {
      fullText = finalResp.text();
      if (fullText) handlers.onToken?.(fullText);
    }
  } catch {
    /* final response check is best-effort after stream completes */
  }

  const latencyMs = Math.round(performance.now() - started);
  const ranOnDevice = observedSource === InferenceSource.ON_DEVICE;
  const routeUsed: HybridTelemetry["routeUsed"] = ranOnDevice
    ? "on-device"
    : modeRequested === InferenceMode.ONLY_IN_CLOUD
    ? "cloud-forced"
    : "cloud-fallback";

  const externalBytesUploaded = ranOnDevice
    ? 0
    : new TextEncoder().encode(prompt).length;

  const fallbackReason =
    routeUsed === "cloud-fallback"
      ? nanoStatus === "available"
        ? "escalated by SDK capability check"
        : `Chrome Gemini Nano ${nanoStatus}`
      : undefined;

  const citations =
    fullText && !handlers.skipCitationVerify
      ? await collectCitationsFromReply(fullText)
      : [];

  return {
    text: fullText,
    citations,
    telemetry: {
      routeUsed,
      modeRequested,
      modelName: ranOnDevice ? "Gemini Nano (On-Device)" : cloudModelName,
      nanoStatus,
      latencyMs,
      compressedTokens,
      rawRepoTokens,
      reductionPct,
      externalBytesUploaded,
      fallbackReason,
    },
  };
}

interface GenericGraphNode {
  id?: string;
  type?: string;
  label?: string;
  path?: string;
  file?: string;
  layer?: string;
  rank?: number;
  pagerank?: number;
  size?: number;
  lines?: number;
  data?: {
    path?: string;
    file?: string;
    layer?: string;
    rank?: number;
    pagerank?: number;
    size?: number;
    lines?: number;
  };
}

interface GenericGraphEdge {
  source?: string;
  target?: string;
}

export function buildLocalGraphRepoMap(
  rawNodes: unknown[] = [],
  rawEdges: unknown[] = [],
  budgetChars = 12_000
): RepoMapResponse | null {
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) return null;

  const degree = new Map<string, number>();
  for (const rawEdge of rawEdges) {
    const e = rawEdge as GenericGraphEdge;
    if (e?.source) degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
    if (e?.target) degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
  }

  const symbolsByFile = new Map<string, string[]>();
  const fileNodes: {
    id: string;
    path: string;
    layer: string;
    score: number;
    bytes: number;
  }[] = [];

  for (const rawNode of rawNodes) {
    const n = rawNode as GenericGraphNode;
    const nodeType = (n.type ?? "").toLowerCase();
    const id = n.id ?? "";
    const filePath =
      n.data?.path ?? n.path ?? n.data?.file ?? n.file ?? n.label ?? id;

    if (nodeType === "function" || nodeType === "class" || nodeType === "symbol") {
      const ownerFile = n.data?.file ?? n.file ?? n.data?.path ?? n.path ?? "";
      const symLabel = n.label ?? id;
      if (ownerFile && symLabel) {
        const list = symbolsByFile.get(ownerFile) ?? [];
        if (list.length < 12 && !list.includes(symLabel)) list.push(symLabel);
        symbolsByFile.set(ownerFile, list);
      }
      continue;
    }

    if (nodeType === "file" || id.startsWith("file:")) {
      const deg = degree.get(id) ?? 0;
      const pr = n.data?.pagerank ?? n.pagerank ?? 0;
      const rankBonus =
        typeof (n.data?.rank ?? n.rank) === "number"
          ? Math.max(0, 7 - (n.data?.rank ?? n.rank ?? 6))
          : 0;
      const sizeBytes =
        n.data?.size ?? n.size ?? (n.data?.lines ?? n.lines ?? 80) * 32;
      fileNodes.push({
        id,
        path: String(filePath).replace(/^file:/, ""),
        layer: n.data?.layer ?? n.layer ?? "module",
        score: pr * 100 + deg * 2 + rankBonus,
        bytes: Math.max(128, Number(sizeBytes) || 1024),
      });
    }
  }

  if (fileNodes.length === 0) return null;
  fileNodes.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));

  let out = "";
  let filesIncluded = 0;
  let totalRawBytes = 0;
  for (const f of fileNodes) totalRawBytes += f.bytes;

  for (const f of fileNodes) {
    const syms = symbolsByFile.get(f.path) ?? [];
    const line =
      syms.length > 0
        ? `${f.path} [${f.layer}] — ${syms.join(", ")}\n`
        : `${f.path} [${f.layer}]\n`;
    if (out.length + line.length > budgetChars && filesIncluded > 0) break;
    out += line;
    filesIncluded += 1;
  }

  const mapTokens = estimateTokens(out);
  const fullContextTokens = Math.max(mapTokens, Math.round(totalRawBytes / 4));
  const reductionPct =
    fullContextTokens > mapTokens
      ? Number((((fullContextTokens - mapTokens) / fullContextTokens) * 100).toFixed(1))
      : 0;

  return {
    available: true,
    reason: "client-side graph map",
    text: out.trimEnd(),
    header: `Client AST map (${filesIncluded} of ${fileNodes.length} files)`,
    entries: [],
    tokens: mapTokens,
    budget_tokens: Math.round(budgetChars / 4),
    files_included: filesIncluded,
    files_total: fileNodes.length,
    budget_exhausted: filesIncluded < fileNodes.length,
    full_context_tokens: fullContextTokens,
    reduction_pct: reductionPct,
    baseline: {
      tokens: fullContextTokens,
      files_measured: fileNodes.length,
      files_total: fileNodes.length,
      truncated: false,
      bytes_measured: totalRawBytes,
    },
    root: null,
  };
}

export async function streamHybridRepoChat(
  mode: string,
  question: string,
  repo: string | null,
  handlers: HybridGenerationHandlers & {
    onCompressionReady?: (map: RepoMapResponse) => void;
    previewName?: string | null;
    rawNodes?: unknown[];
    rawEdges?: unknown[];
  } = {}
): Promise<HybridGenerationResult> {
  let mapText = "(Repo graph summary unavailable — answering from prompt)";
  let compressedTokens = 0;
  let rawRepoTokens = 0;
  let reductionPct = 0;

  const applyMap = (map: RepoMapResponse) => {
    handlers.onCompressionReady?.(map);
    if (map.available && map.text) {
      mapText = map.text.slice(0, 14_000);
      compressedTokens = map.tokens;
      rawRepoTokens = map.full_context_tokens || map.baseline?.tokens || map.tokens;
      reductionPct = map.reduction_pct || 0;
      return true;
    }
    return false;
  };

  let loadedFromServer = false;
  if (!handlers.previewName) {
    try {
      const serverMap = await getRepoMap(3500);
      loadedFromServer = applyMap(serverMap);
    } catch {
      /* backend offline / cold start — fall back to client graph map */
    }
  }

  if (!loadedFromServer) {
    const clientMap = buildLocalGraphRepoMap(handlers.rawNodes, handlers.rawEdges);
    if (clientMap) {
      applyMap(clientMap);
    }
  }

  const prompt = [
    `You are RepoScope, an architectural code assistant analyzing repository "${repo || "local"}".`,
    `Mode: ${mode}.`,
    "Use ONLY the PageRank-compressed AST repository map below. Cite exact file paths in backticks like `path/to/file.py:line`.",
    "",
    `--- COMPRESSED REPO MAP (${compressedTokens} tokens vs ${rawRepoTokens} raw tokens; ${reductionPct}% reduction) ---`,
    mapText,
    "--- END REPO MAP ---",
    "",
    `User question: ${question}`,
  ].join("\n");

  return runHybridPrompt(
    prompt,
    {
      compressedTokens: estimateTokens(prompt),
      rawRepoTokens: rawRepoTokens || estimateTokens(prompt),
      reductionPct,
    },
    {
      ...handlers,
      skipCitationVerify: Boolean(handlers.previewName) || handlers.skipCitationVerify,
    }
  );
}

export async function explainSecurityFindingHybrid(
  finding: {
    type: string;
    severity: string;
    file: string;
    line: number;
    detail: string;
    suggestion?: string;
    cwe?: string;
    source_file?: string;
    sink_file?: string;
  },
  preference?: HybridPreference
): Promise<HybridGenerationResult> {
  const prompt = [
    "You are RepoScope's local security triage assistant.",
    "Explain why this static/taint finding matters and provide a concise, copy-paste safe remediation fix in 3 short bullet points.",
    "",
    `Type: ${finding.type} (${finding.severity}${finding.cwe ? `, ${finding.cwe}` : ""})`,
    `Location: ${finding.file}:${finding.line}`,
    finding.source_file ? `Taint flow: ${finding.source_file} -> ${finding.sink_file}` : "",
    `Finding: ${finding.detail}`,
    finding.suggestion ? `Static hint: ${finding.suggestion}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return runHybridPrompt(prompt, undefined, { preference });
}

export async function hintOnboardingChallengeHybrid(
  challenge: {
    title?: string;
    prompt: string;
    options: string[];
  },
  tierName: string,
  filesSummary: string[],
  preference?: HybridPreference
): Promise<HybridGenerationResult> {
  const prompt = [
    "You are RepoScope's Student Onboarding tutor.",
    "Give a concise 2-sentence architectural hint WITHOUT directly revealing which option letter (A/B/C/D) to click.",
    "",
    `Topological Tier: ${tierName}`,
    filesSummary.length > 0 ? `Key modules in tier: ${filesSummary.slice(0, 6).join(", ")}` : "",
    `Question: ${challenge.prompt}`,
    `Options:\n${challenge.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n");

  return runHybridPrompt(prompt, undefined, { preference });
}
