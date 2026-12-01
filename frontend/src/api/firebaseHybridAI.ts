/**
 * firebaseHybridAI.ts
 * Firebase AI Logic Hybrid Inference wrapper for RepoScope.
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
import {
  prepareAgentTools,
  verifyCitation,
  type ChatAction,
  type CitationItem,
  type ExecutedTool,
} from "./client";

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
const CLOUD_QUOTA_STORAGE_KEY = "rs-hybrid-cloud-quota-v1";

const DEFAULT_CLOUD_COOLDOWN_MS = 5_000;
const DEFAULT_CLOUD_HOURLY_LIMIT = 12;
const DEFAULT_CLOUD_DAILY_LIMIT = 30;
const RATE_LIMIT_BACKOFF_MS = 60_000;
const ONE_HOUR_MS = 3_600_000;
const ONE_DAY_MS = 86_400_000;

export interface CloudQuotaConfig {
  modelName: string;
  enabled: boolean;
  cooldownMs: number;
  hourlyLimit: number;
  dailyLimit: number;
}

export interface CloudQuotaStatus {
  enabled: boolean;
  cooldownMs: number;
  cooldownRemainingMs: number;
  hourlyUsed: number;
  hourlyLimit: number;
  hourlyRemaining: number;
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
  blockedUntil: number;
  inFlight: boolean;
}

export type CloudLimitReason =
  | "disabled"
  | "in_flight"
  | "cooldown"
  | "hourly_limit"
  | "daily_limit"
  | "rate_limited";

export class HybridCloudLimitError extends Error {
  readonly reason: CloudLimitReason;
  readonly retryAfterMs: number;

  constructor(message: string, reason: CloudLimitReason, retryAfterMs = 0) {
    super(message);
    this.name = "HybridCloudLimitError";
    this.reason = reason;
    this.retryAfterMs = retryAfterMs;
  }
}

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
let cachedCloudConfig: CloudQuotaConfig | null = null;
let cloudRequestInFlight = false;

interface PersistedQuotaState {
  timestamps: number[];
  lastRequestAt: number;
  blockedUntil: number;
}

function getDefaultCloudConfig(): CloudQuotaConfig {
  return {
    modelName:
      import.meta.env.VITE_FIREBASE_HYBRID_CLOUD_MODEL || "gemini-3.5-flash-lite",
    enabled: true,
    cooldownMs: DEFAULT_CLOUD_COOLDOWN_MS,
    hourlyLimit: DEFAULT_CLOUD_HOURLY_LIMIT,
    dailyLimit: DEFAULT_CLOUD_DAILY_LIMIT,
  };
}

function parseRcBool(raw: string, fallback: boolean): boolean {
  const normalized = raw.trim().toLowerCase();
  if (normalized === "false" || normalized === "0" || normalized === "off") return false;
  if (normalized === "true" || normalized === "1" || normalized === "on") return true;
  return fallback;
}

function parseRcNonNegInt(raw: string, fallback: number): number {
  const n = Number(raw.trim());
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function readQuotaState(now = Date.now()): PersistedQuotaState {
  try {
    const raw = localStorage.getItem(CLOUD_QUOTA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedQuotaState>;
      const timestamps = Array.isArray(parsed.timestamps)
        ? parsed.timestamps.filter(
            (t): t is number => typeof t === "number" && Number.isFinite(t) && now - t < ONE_DAY_MS
          )
        : [];
      const lastRequestAt =
        typeof parsed.lastRequestAt === "number" && Number.isFinite(parsed.lastRequestAt)
          ? parsed.lastRequestAt
          : timestamps.length > 0
          ? timestamps[timestamps.length - 1]
          : 0;
      const blockedUntil =
        typeof parsed.blockedUntil === "number" && parsed.blockedUntil > now
          ? parsed.blockedUntil
          : 0;
      return { timestamps, lastRequestAt, blockedUntil };
    }
  } catch {
    /* ignore storage failures */
  }
  return { timestamps: [], lastRequestAt: 0, blockedUntil: 0 };
}

function writeQuotaState(state: PersistedQuotaState): void {
  try {
    localStorage.setItem(CLOUD_QUOTA_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage failures */
  }
}

function emitHybridChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(HYBRID_CHANGE_EVENT, { detail: { quotaUpdated: true } }));
  }
}

function isCloudRateLimitError(err: unknown): boolean {
  const msg =
    err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /429|resource[_ ]exhausted|quota|too many requests|rate[_ ]?limit/i.test(
    msg
  );
}

export function getCloudQuotaStatus(now = Date.now()): CloudQuotaStatus {
  const cfg = cachedCloudConfig ?? getDefaultCloudConfig();
  const state = readQuotaState(now);
  const hourlyUsed = state.timestamps.filter((t) => now - t < ONE_HOUR_MS).length;
  const dailyUsed = state.timestamps.length;
  const cooldownSinceLast =
    state.lastRequestAt > 0
      ? Math.max(0, cfg.cooldownMs - (now - state.lastRequestAt))
      : 0;
  const backoffRemaining =
    state.blockedUntil > now ? state.blockedUntil - now : 0;

  return {
    enabled: cfg.enabled,
    cooldownMs: cfg.cooldownMs,
    cooldownRemainingMs: Math.max(cooldownSinceLast, backoffRemaining),
    hourlyUsed,
    hourlyLimit: cfg.hourlyLimit,
    hourlyRemaining: Math.max(0, cfg.hourlyLimit - hourlyUsed),
    dailyUsed,
    dailyLimit: cfg.dailyLimit,
    dailyRemaining: Math.max(0, cfg.dailyLimit - dailyUsed),
    blockedUntil: state.blockedUntil,
    inFlight: cloudRequestInFlight,
  };
}

function enforceCloudQuota(cfg: CloudQuotaConfig, now = Date.now()): void {
  if (!cfg.enabled) {
    throw new HybridCloudLimitError(
      "Shared Cloud Gemini fallback is temporarily disabled. Enable Chrome Gemini Nano for unlimited 0 B local inference or add your own free Groq/OpenRouter key in AI Settings.",
      "disabled"
    );
  }
  if (cloudRequestInFlight) {
    throw new HybridCloudLimitError(
      "A Cloud Gemini request is already in flight. Wait for it to finish, or enable Chrome Gemini Nano for unlimited local inference.",
      "in_flight",
      cfg.cooldownMs
    );
  }
  const status = getCloudQuotaStatus(now);
  if (status.blockedUntil > now) {
    const secs = Math.max(1, Math.ceil((status.blockedUntil - now) / 1000));
    throw new HybridCloudLimitError(
      `Cloud Gemini quota backoff active (${secs}s remaining). Enable Chrome Gemini Nano (unlimited, 0 B uploaded) or add your own free Groq/OpenRouter key in AI Settings.`,
      "rate_limited",
      status.blockedUntil - now
    );
  }
  if (status.cooldownRemainingMs > 0) {
    const secs = Math.max(1, Math.ceil(status.cooldownRemainingMs / 1000));
    throw new HybridCloudLimitError(
      `Please wait ${secs}s before the next Cloud Gemini request, or switch to Chrome Gemini Nano for unlimited 0 B local inference.`,
      "cooldown",
      status.cooldownRemainingMs
    );
  }
  if (status.hourlyRemaining <= 0) {
    throw new HybridCloudLimitError(
      `Hourly Cloud Gemini demo cap reached (${cfg.hourlyLimit}/hr). Enable Chrome Gemini Nano for unlimited local Q&A or add a free Groq/OpenRouter key in AI Settings.`,
      "hourly_limit",
      ONE_HOUR_MS
    );
  }
  if (status.dailyRemaining <= 0) {
    throw new HybridCloudLimitError(
      `Daily Cloud Gemini demo cap reached (${cfg.dailyLimit}/day). Enable Chrome Gemini Nano for unlimited local Q&A or add a free Groq/OpenRouter key in AI Settings.`,
      "daily_limit",
      ONE_DAY_MS
    );
  }
}

function recordCloudRequest(now = Date.now()): void {
  const state = readQuotaState(now);
  state.timestamps.push(now);
  state.lastRequestAt = now;
  writeQuotaState(state);
  emitHybridChange();
}

function triggerCloudBackoff(durationMs = RATE_LIMIT_BACKOFF_MS, now = Date.now()): void {
  const state = readQuotaState(now);
  state.blockedUntil = Math.max(state.blockedUntil, now + durationMs);
  state.lastRequestAt = now;
  writeQuotaState(state);
  emitHybridChange();
}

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

export async function getCloudQuotaConfig(): Promise<CloudQuotaConfig> {
  if (cachedCloudConfig) return cachedCloudConfig;
  const defaults = getDefaultCloudConfig();
  try {
    const app = ensureFirebaseApp();
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = 3_600_000;
    rc.defaultConfig = {
      hybrid_cloud_model: defaults.modelName,
      hybrid_cloud_enabled: String(defaults.enabled),
      hybrid_cloud_cooldown_ms: String(defaults.cooldownMs),
      hybrid_cloud_hourly_limit: String(defaults.hourlyLimit),
      hybrid_cloud_daily_limit: String(defaults.dailyLimit),
    };
    await Promise.race([
      fetchAndActivate(rc),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
    const resolved: CloudQuotaConfig = {
      modelName: getString(rc, "hybrid_cloud_model").trim() || defaults.modelName,
      enabled: parseRcBool(getString(rc, "hybrid_cloud_enabled"), defaults.enabled),
      cooldownMs: parseRcNonNegInt(
        getString(rc, "hybrid_cloud_cooldown_ms"),
        defaults.cooldownMs
      ),
      hourlyLimit: parseRcNonNegInt(
        getString(rc, "hybrid_cloud_hourly_limit"),
        defaults.hourlyLimit
      ),
      dailyLimit: parseRcNonNegInt(
        getString(rc, "hybrid_cloud_daily_limit"),
        defaults.dailyLimit
      ),
    };
    cachedCloudConfig = resolved;
    emitHybridChange();
    return resolved;
  } catch {
    cachedCloudConfig = defaults;
    return defaults;
  }
}

export async function getActiveCloudModel(): Promise<string> {
  const cfg = await getCloudQuotaConfig();
  return cfg.modelName;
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
  const matches = reply.match(/[\w./@-]+\.[A-Za-z0-9]+(?::\d+(?:-\d+)?)?/g) ?? [];
  const unique = Array.from(new Set(matches)).slice(0, 6);
  const items: CitationItem[] = [];
  await Promise.all(
    unique.map(async (raw) => {
      const [filePath, rangeStr] = raw.split(":");
      const [startStr, endStr] = (rangeStr ?? "").split("-");
      const lineNum = startStr ? parseInt(startStr, 10) : undefined;
      const endLineNum = endStr ? parseInt(endStr, 10) : undefined;
      try {
        const verified = await verifyCitation(
          filePath,
          Number.isFinite(lineNum) ? lineNum : undefined,
          Number.isFinite(endLineNum) ? endLineNum : undefined,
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
  actions?: ChatAction[];
  executedTools?: ExecutedTool[];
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
  const compressedTokens =
    compressionStats?.compressedTokens ?? estimateTokens(prompt);
  const rawRepoTokens =
    compressionStats?.rawRepoTokens ?? compressedTokens;
  const reductionPct =
    compressionStats?.reductionPct ??
    (rawRepoTokens > compressedTokens
      ? Number((((rawRepoTokens - compressedTokens) / rawRepoTokens) * 100).toFixed(1))
      : 0);

  // Chrome Gemini Nano stays completely unlimited (0 B uploaded); only Cloud
  // GoogleAIBackend requests are protected by Remote Config + localStorage quotas.
  const willAttemptCloud =
    pref === "cloud" || (pref === "auto" && nanoStatus !== "available");
  const cloudConfig = willAttemptCloud
    ? await getCloudQuotaConfig()
    : cachedCloudConfig ?? getDefaultCloudConfig();
  const cloudModelName = cloudConfig.modelName;

  if (willAttemptCloud) {
    enforceCloudQuota(cloudConfig);
    cloudRequestInFlight = true;
    recordCloudRequest();
  }

  let fullText = "";
  let observedSource: InferenceSource | undefined;

  try {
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
  } catch (err) {
    if (err instanceof HybridCloudLimitError) {
      throw err;
    }
    if (isCloudRateLimitError(err)) {
      triggerCloudBackoff(RATE_LIMIT_BACKOFF_MS);
      throw new HybridCloudLimitError(
        "Cloud Gemini API returned 429 / quota exhausted. Pausing Cloud fallback for 60s — enable Chrome Gemini Nano (unlimited, 0 B uploaded) or add your own free Groq/OpenRouter key in AI Settings.",
        "rate_limited",
        RATE_LIMIT_BACKOFF_MS
      );
    }
    throw err;
  } finally {
    if (willAttemptCloud) {
      cloudRequestInFlight = false;
      emitHybridChange();
    }
  }

  const latencyMs = Math.round(performance.now() - started);
  const ranOnDevice = observedSource === InferenceSource.ON_DEVICE;
  if (!willAttemptCloud && !ranOnDevice) {
    // Unexpected SDK capability escalation still count against daily/hourly cap
    recordCloudRequest();
  }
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

  const prefNow = handlers.preference ?? getHybridPreference();
  const mapTokenBudget = prefNow === "cloud" ? 3500 : 1600;
  const maxMapChars = prefNow === "cloud" ? 14_000 : 6_400;

  const applyMap = (map: RepoMapResponse) => {
    handlers.onCompressionReady?.(map);
    if (map.available && map.text) {
      mapText = map.text.slice(0, maxMapChars);
      compressedTokens = map.tokens;
      rawRepoTokens = map.full_context_tokens || map.baseline?.tokens || map.tokens;
      reductionPct = map.reduction_pct || 0;
      return true;
    }
    return false;
  };

  let loadedFromServer = false;
  let agentActions: ChatAction[] = [];
  let executedTools: ExecutedTool[] = [];
  let toolContext = "";

  if (!handlers.previewName) {
    const [mapRes, agentRes] = await Promise.all([
      getRepoMap(mapTokenBudget).catch(() => null),
      prepareAgentTools(mode, question, repo, handlers.signal).catch(() => null),
    ]);
    if (mapRes) {
      loadedFromServer = applyMap(mapRes);
    }
    if (agentRes) {
      agentActions = agentRes.actions ?? [];
      executedTools = agentRes.executed_tools ?? [];
      toolContext = agentRes.tool_context ?? "";
    }
  }

  if (!loadedFromServer) {
    const clientMap = buildLocalGraphRepoMap(
      handlers.rawNodes,
      handlers.rawEdges,
      maxMapChars
    );
    if (clientMap) {
      applyMap(clientMap);
    }
  }

  const promptParts = [
    `You are RepoScope, an agentic architectural code assistant analyzing repository "${repo || "local"}".`,
    `Mode: ${mode}.`,
    "Use ONLY real file paths and symbols present in the compressed AST map or tool results below (never output generic placeholder paths). Wrap every cited file and line range in backticks with a concrete line number (exactFile:line).",
    "",
    `--- COMPRESSED REPO MAP (${compressedTokens} tokens vs ${rawRepoTokens} raw tokens; ${reductionPct}% reduction) ---`,
    mapText,
    "--- END REPO MAP ---",
  ];
  if (toolContext) {
    promptParts.push(
      "",
      "--- EXECUTED REPOSCOPE TOOLS (LIVE RESULTS) ---",
      toolContext.slice(0, prefNow === "cloud" ? 5000 : 2200),
      "--- END EXECUTED TOOLS ---"
    );
  }
  promptParts.push("", `User question: ${question}`);
  const prompt = promptParts.join("\n");

  const result = await runHybridPrompt(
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
  return {
    ...result,
    actions: agentActions,
    executedTools,
  };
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
