import { Cpu, Cloud, ShieldCheck } from "lucide-react";
import type { HybridTelemetry } from "../api/firebaseHybridAI";

interface Props {
  telemetry: HybridTelemetry;
  compact?: boolean;
}

export default function HybridRouteBadge({ telemetry, compact = false }: Props) {
  const isLocal = telemetry.routeUsed === "on-device";

  return (
    <div
      data-testid="hybrid-route-badge"
      data-route={telemetry.routeUsed}
      className={`mt-2 inline-flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono border ${
        isLocal
          ? "bg-accent-emerald/10 border-accent-emerald/35 text-accent-emerald"
          : "bg-accent-violet/10 border-accent-violet/35 text-accent-violet"
      }`}
    >
      {isLocal ? (
        <ShieldCheck size={11} className="shrink-0" />
      ) : telemetry.routeUsed === "cloud-forced" ? (
        <Cloud size={11} className="shrink-0" />
      ) : (
        <Cpu size={11} className="shrink-0" />
      )}
      <span className="font-bold">
        {isLocal
          ? "ON-DEVICE (Gemini Nano)"
          : telemetry.routeUsed === "cloud-forced"
          ? `CLOUD (${telemetry.modelName})`
          : `CLOUD FALLBACK (${telemetry.modelName})`}
      </span>
      <span className="opacity-80">
        · {isLocal ? "0 B uploaded" : `${telemetry.externalBytesUploaded} B sent`}
      </span>
      <span className="opacity-80">· {telemetry.latencyMs}ms</span>
      {!compact && telemetry.reductionPct > 0 && (
        <span className="opacity-80">
          · {telemetry.reductionPct}% AST compressed
        </span>
      )}
      {!compact && telemetry.fallbackReason && (
        <span className="opacity-75">· {telemetry.fallbackReason}</span>
      )}
    </div>
  );
}
