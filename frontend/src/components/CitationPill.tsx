import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CitationItem } from "../api/client";
import { CheckCircle2, AlertCircle, FileCode, CornerDownRight } from "lucide-react";

interface Props {
  citation: CitationItem;
  onCitationClick?: (citation: CitationItem) => void;
}

export default function CitationPill({ citation, onCitationClick }: Props) {
  const [tooltipPos, setTooltipPos] = useState<{
    top: number;
    left: number;
    placeAbove: boolean;
  } | null>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  const openTooltip = () => {
    const el = pillRef.current;
    if (!el || typeof window === "undefined") {
      setTooltipPos({ top: 100, left: 20, placeAbove: false });
      return;
    }
    const rect = el.getBoundingClientRect();
    const placeAbove = rect.top >= 240;
    const width = 336;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;
    setTooltipPos({ top, left, placeAbove });
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTooltipPos(null);
    onCitationClick?.(citation);
    window.dispatchEvent(
      new CustomEvent("reposcope:focus-node", {
        detail: {
          nodeId: citation.node_id,
          file: citation.path,
          line: citation.start_line,
        },
      }),
    );
  };

  const isVerified = Boolean(citation.verified);
  const lineLabel =
    citation.start_line != null
      ? citation.end_line != null && citation.end_line !== citation.start_line
        ? `:${citation.start_line}-${citation.end_line}`
        : `:${citation.start_line}`
      : "";

  const displayText = citation.symbol
    ? `${citation.symbol} (${citation.path}${lineLabel})`
    : `${citation.path}${lineLabel}`;

  const previewCard = tooltipPos && (
    <span
      data-testid="citation-hover-preview"
      style={{
        position: "fixed",
        top: `${tooltipPos.top}px`,
        left: `${tooltipPos.left}px`,
        transform: tooltipPos.placeAbove ? "translateY(-100%)" : "none",
        zIndex: 9999,
      }}
      className="
        w-84 max-w-[336px] p-2.5 rounded-lg block
        bg-bg-panel border border-border-default shadow-xl text-xs text-text-primary
        pointer-events-none transition-opacity duration-150
      "
    >
      <span className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-border-subtle">
        <span className="flex items-center gap-1.5 truncate">
          <FileCode size={13} className="text-accent-cyan shrink-0" />
          <span className="font-mono font-semibold truncate text-text-primary">
            {citation.path}
            {lineLabel}
          </span>
        </span>
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold shrink-0 ${
            isVerified
              ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
              : "bg-amber-100 text-amber-900 border border-amber-300"
          }`}
        >
          {isVerified ? `${Math.round(citation.confidence * 100)}% verified` : "unverified"}
        </span>
      </span>

      <span className="space-y-1 mb-2 text-text-secondary text-[11px] block">
        {citation.symbol && (
          <span className="block">
            <span className="text-text-muted">Symbol: </span>
            <span className="font-mono text-accent-emerald font-semibold">{citation.symbol}</span>
          </span>
        )}
        {citation.node_id && (
          <span className="block">
            <span className="text-text-muted">Node: </span>
            <span className="font-mono text-text-secondary">{citation.node_id}</span>
          </span>
        )}
        <span className="block">
          <span className="text-text-muted">Reason: </span>
          <span className="capitalize">{citation.reason}</span>
        </span>
      </span>

      {citation.preview ? (
        <span className="block p-2 rounded bg-bg-base/80 border border-border-subtle text-[11px] font-mono text-text-primary overflow-x-auto max-h-36 whitespace-pre">
          {citation.preview}
        </span>
      ) : (
        <span className="block text-text-muted italic text-[11px]">
          {isVerified ? "No preview available" : `Cannot preview: ${citation.reason}`}
        </span>
      )}
    </span>
  );

  return (
    <span
      ref={pillRef}
      className="relative inline-block my-0.5 mx-0.5 align-middle"
      onMouseEnter={openTooltip}
      onMouseLeave={() => setTooltipPos(null)}
    >
      <button
        type="button"
        onClick={handleClick}
        onFocus={openTooltip}
        onBlur={() => setTooltipPos(null)}
        data-testid="citation-pill"
        data-verified={isVerified}
        aria-label={isVerified ? `Verified citation: ${displayText}` : `Unverified citation: ${displayText}`}
        className={`
          inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono transition-all duration-150 cursor-pointer shadow-sm
          ${
            isVerified
              ? "bg-emerald-50 text-emerald-900 border border-emerald-500/60 hover:bg-emerald-100 hover:border-emerald-600"
              : "bg-amber-50 text-amber-950 border border-dashed border-amber-500 hover:bg-amber-100 hover:border-amber-600"
          }
        `}
      >
        {isVerified ? (
          citation.reason === "snapped" ? (
            <CornerDownRight size={12} className="text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 size={12} className="text-emerald-700 shrink-0" aria-hidden="true" />
          )
        ) : (
          <AlertCircle size={12} className="text-amber-700 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate max-w-[280px] font-medium">{displayText}</span>
        {!isVerified && (
          <span className="text-[10px] bg-amber-200/80 text-amber-900 font-sans font-bold uppercase tracking-wider px-1 py-0.5 rounded ml-0.5">
            unverified
          </span>
        )}
      </button>

      {previewCard && typeof document !== "undefined"
        ? createPortal(previewCard, document.body)
        : previewCard}
    </span>
  );
}
