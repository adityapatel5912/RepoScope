import React, { useEffect, useMemo, useState } from "react";
import dagre from "@dagrejs/dagre";
import ReactFlow, {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from "reactflow";
import "reactflow/dist/style.css";
import { FileCode2, GitFork, Layers, Search, Ticket, X } from "lucide-react";
import type { GraphEdge, GraphNode } from "../bridge";

export type GraphViewMode = "code" | "jira" | "unified";

export interface GraphCanvasProps {
  mode: GraphViewMode;
  codeNodes: GraphNode[];
  codeEdges: GraphEdge[];
  jiraNodes: GraphNode[];
  jiraEdges: GraphEdge[];
  loading?: boolean;
  repoUrl?: string;
}

interface CustomNodeData {
  raw: GraphNode;
  kind: "jira_issue" | "file" | "symbol";
  shortLabel: string;
  subtitle?: string;
  selected?: boolean;
}

const NODE_WIDTH = 216;
const NODE_HEIGHT = 64;

function shortName(node: GraphNode): string {
  if (node.type === "jira_issue") {
    return node.key || node.label || node.id;
  }
  const raw = node.label || node.file || node.id;
  if (raw.includes("/")) {
    const parts = raw.split("/");
    return parts.slice(-2).join("/");
  }
  return raw;
}

const ScopeNode: React.FC<NodeProps<CustomNodeData>> = ({ data }) => {
  const { kind, shortLabel, subtitle, raw, selected } = data;

  const palette =
    kind === "jira_issue"
      ? "border-atlassian-purple bg-atlassian-purpleSoft text-atlassian-ink"
      : kind === "symbol"
        ? "border-emerald-300 bg-emerald-50 text-atlassian-ink"
        : "border-blue-300 bg-white text-atlassian-ink";

  const badgePalette =
    kind === "jira_issue"
      ? "bg-atlassian-purple text-white"
      : kind === "symbol"
        ? "bg-emerald-600 text-white"
        : "bg-atlassian-blue text-white";

  return (
    <div
      className={`w-[216px] rounded-md border px-2.5 py-2 shadow-sm transition ${palette} ${
        selected ? "ring-2 ring-atlassian-blue ring-offset-1" : ""
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !bg-slate-400" />
      <div className="flex items-center justify-between gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgePalette}`}
        >
          {kind === "jira_issue" ? (
            <Ticket className="h-2.5 w-2.5" />
          ) : kind === "symbol" ? (
            <GitFork className="h-2.5 w-2.5" />
          ) : (
            <FileCode2 className="h-2.5 w-2.5" />
          )}
          {kind === "jira_issue" ? raw.issue_type || "Issue" : raw.symbol_kind || kind}
        </span>
        {kind === "jira_issue" && raw.status && (
          <span className="truncate rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-atlassian-subtle">
            {raw.status}
          </span>
        )}
      </div>
      <div className="mt-1 truncate font-mono text-[11px] font-semibold" title={raw.label || raw.id}>
        {shortLabel}
      </div>
      {subtitle && (
        <div className="truncate text-[10px] text-atlassian-muted" title={subtitle}>
          {subtitle}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !bg-slate-400" />
    </div>
  );
};

const nodeTypes = {
  scopeNode: ScopeNode,
};

function layoutWithDagre(
  rawNodes: GraphNode[],
  rawEdges: GraphEdge[],
  selectedId: string | null,
): { nodes: Node<CustomNodeData>[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 30, ranksep: 85, marginx: 20, marginy: 20 });

  for (const n of rawNodes) {
    g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  const nodeIds = new Set(rawNodes.map((n) => n.id));
  const validEdges = rawEdges.filter(
    (e) => e.source && e.target && e.source !== e.target && nodeIds.has(e.source) && nodeIds.has(e.target),
  );

  for (const e of validEdges) {
    g.setEdge(e.source, e.target);
  }

  dagre.layout(g);

  const rfNodes: Node<CustomNodeData>[] = rawNodes.map((n) => {
    const pos = g.node(n.id) ?? { x: 0, y: 0 };
    const kind: CustomNodeData["kind"] =
      n.type === "jira_issue" ? "jira_issue" : n.type === "file" ? "file" : "symbol";

    const subtitle =
      kind === "jira_issue"
        ? n.summary || "Jira Work Item"
        : n.file && n.file !== n.label
          ? n.file
          : n.language || undefined;

    return {
      id: n.id,
      type: "scopeNode",
      position: { x: pos.x - NODE_WIDTH / 2, y: pos.y - NODE_HEIGHT / 2 },
      data: {
        raw: n,
        kind,
        shortLabel: shortName(n),
        subtitle,
        selected: selectedId === n.id,
      },
    };
  });

  const rfEdges: Edge[] = validEdges.map((e, idx) => {
    const etype = (e.type || "imports").toLowerCase();
    const isTouches = etype === "touches";
    const isBlocks = etype === "blocks";
    const isParent = etype === "parent_of";

    const stroke = isTouches
      ? "#6E5DC6"
      : isBlocks
        ? "#C9372C"
        : isParent
          ? "#B38600"
          : "#8590A2";

    return {
      id: `${e.source}->${e.target}:${etype}:${idx}`,
      source: e.source,
      target: e.target,
      label: isTouches || isBlocks || isParent ? etype : undefined,
      animated: isTouches,
      style: {
        stroke,
        strokeWidth: isTouches || isBlocks ? 2 : 1.4,
        strokeDasharray: isTouches ? "5 4" : undefined,
      },
      labelStyle: { fontSize: 10, fontWeight: 600, fill: stroke },
      labelBgStyle: { fill: "#FFFFFF", fillOpacity: 0.9 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: stroke,
        width: 15,
        height: 15,
      },
    };
  });

  return { nodes: rfNodes, edges: rfEdges };
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  mode,
  codeNodes,
  codeEdges,
  jiraNodes,
  jiraEdges,
  loading,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [includeSymbols, setIncludeSymbols] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const { filteredNodes, filteredEdges, totalAvailable } = useMemo(() => {
    let sourceNodes: GraphNode[] = [];
    let sourceEdges: GraphEdge[] = [];

    if (mode === "code") {
      sourceNodes = includeSymbols
        ? codeNodes
        : codeNodes.filter((n) => n.type === "file");
      sourceEdges = codeEdges;
    } else if (mode === "jira") {
      sourceNodes = jiraNodes.filter((n) => n.type === "jira_issue");
      sourceEdges = jiraEdges.filter((e) =>
        ["parent_of", "blocks", "relates_to"].includes((e.type || "").toLowerCase()),
      );
    } else {
      sourceNodes = includeSymbols
        ? jiraNodes
        : jiraNodes.filter((n) => n.type === "jira_issue" || n.type === "file");
      sourceEdges = jiraEdges;
    }

    const q = searchTerm.trim().toLowerCase();
    let matchedNodes = sourceNodes;
    if (q) {
      matchedNodes = sourceNodes.filter(
        (n) =>
          (n.label || "").toLowerCase().includes(q) ||
          (n.file || "").toLowerCase().includes(q) ||
          (n.summary || "").toLowerCase().includes(q) ||
          (n.key || "").toLowerCase().includes(q),
      );
    }

    // Keep Dagre fast in Forge iframe by ranking top 85 nodes by degree + Jira priority
    const degree = new Map<string, number>();
    for (const e of sourceEdges) {
      degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
      degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
    }

    const cappedNodes = [...matchedNodes]
      .sort((a, b) => {
        const aJira = a.type === "jira_issue" ? 1 : 0;
        const bJira = b.type === "jira_issue" ? 1 : 0;
        if (aJira !== bJira) return bJira - aJira;
        return (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0);
      })
      .slice(0, 85);

    const allowedIds = new Set(cappedNodes.map((n) => n.id));
    const cappedEdges = sourceEdges.filter(
      (e) => allowedIds.has(e.source) && allowedIds.has(e.target),
    );

    return {
      filteredNodes: cappedNodes,
      filteredEdges: cappedEdges,
      totalAvailable: sourceNodes.length,
    };
  }, [mode, codeNodes, codeEdges, jiraNodes, jiraEdges, searchTerm, includeSymbols]);

  const layout = useMemo(
    () => layoutWithDagre(filteredNodes, filteredEdges, selectedNodeId),
    [filteredNodes, filteredEdges, selectedNodeId],
  );

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(layout.nodes);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState(layout.edges);

  useEffect(() => {
    setRfNodes(layout.nodes);
    setRfEdges(layout.edges);
  }, [layout, setRfNodes, setRfEdges]);

  const inspectedNode = useMemo(
    () => filteredNodes.find((n) => n.id === selectedNodeId) ?? null,
    [filteredNodes, selectedNodeId],
  );

  const inspectedConnections = useMemo(() => {
    if (!inspectedNode) return { incoming: [] as GraphEdge[], outgoing: [] as GraphEdge[] };
    return {
      incoming: filteredEdges.filter((e) => e.target === inspectedNode.id),
      outgoing: filteredEdges.filter((e) => e.source === inspectedNode.id),
    };
  }, [inspectedNode, filteredEdges]);

  return (
    <div className="rounded-lg border border-atlassian-border bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-atlassian-border px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-atlassian-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter nodes by file or issue key..."
              className="w-56 rounded border border-atlassian-border bg-atlassian-bg py-1 pl-8 pr-2 text-xs text-atlassian-ink focus:border-atlassian-blue focus:bg-white focus:outline-none"
            />
          </div>

          {mode !== "jira" && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-atlassian-border bg-atlassian-bg px-2 py-1 text-xs text-atlassian-subtle">
              <input
                type="checkbox"
                checked={includeSymbols}
                onChange={(e) => setIncludeSymbols(e.target.checked)}
                className="rounded border-atlassian-border text-atlassian-blue"
              />
              Include AST symbols
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-atlassian-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-atlassian-blue" /> Code File
          </span>
          {mode !== "code" && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-atlassian-purple" /> Jira Issue
            </span>
          )}
          {mode === "unified" && (
            <span className="inline-flex items-center gap-1 font-medium text-atlassian-purple">
              <span className="inline-block w-3 border-t-2 border-dashed border-atlassian-purple" /> touches
            </span>
          )}
          <span className="font-mono tabular-nums">
            Showing {filteredNodes.length}/{totalAvailable} nodes · {filteredEdges.length} edges
          </span>
        </div>
      </div>

      <div className="relative h-[460px] w-full bg-slate-50/60">
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs text-atlassian-muted">
            Building deterministic dependency layout...
          </div>
        ) : filteredNodes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center">
            <Layers className="h-6 w-6 text-atlassian-muted" />
            <div className="text-sm font-medium text-atlassian-ink">
              {mode === "jira"
                ? "No Jira issues found for this project yet"
                : "No graph nodes match the current filter"}
            </div>
            <div className="max-w-md text-xs text-atlassian-muted">
              {mode === "jira"
                ? "Create Jira issues mentioning code files (e.g. auth.py or routes.py) to visualize work hierarchy, blockers, and Jira ↔ Code cross-links."
                : "Try clearing the filter or switching repositories."}
            </div>
          </div>
        ) : (
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            onNodeClick={(_ev, node) => setSelectedNodeId(node.id)}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.2}
            maxZoom={1.8}
          >
            <Background gap={18} size={1} color="#E2E8F0" />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) => {
                const kind = (n.data as CustomNodeData | undefined)?.kind;
                if (kind === "jira_issue") return "#6E5DC6";
                if (kind === "symbol") return "#1F845A";
                return "#0C66E4";
              }}
            />
          </ReactFlow>
        )}

        {inspectedNode && (
          <div className="absolute right-3 top-3 z-10 w-72 rounded-lg border border-atlassian-border bg-white p-3 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-atlassian-muted">
                  {inspectedNode.type === "jira_issue" ? "Jira Issue Node" : "Code Graph Node"}
                </div>
                <div className="mt-0.5 break-all font-mono text-xs font-semibold text-atlassian-ink">
                  {inspectedNode.label || inspectedNode.id}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                aria-label="Close node inspector"
                className="rounded p-1 text-atlassian-muted hover:bg-atlassian-bg hover:text-atlassian-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {inspectedNode.summary && (
              <p className="mt-2 text-xs text-atlassian-subtle">{inspectedNode.summary}</p>
            )}

            <dl className="mt-2 space-y-1 border-t border-atlassian-border pt-2 text-[11px]">
              {inspectedNode.file && (
                <div className="flex justify-between gap-2">
                  <dt className="text-atlassian-muted">File</dt>
                  <dd className="truncate font-mono text-atlassian-ink">{inspectedNode.file}</dd>
                </div>
              )}
              {typeof inspectedNode.line === "number" && inspectedNode.line > 0 && (
                <div className="flex justify-between gap-2">
                  <dt className="text-atlassian-muted">Line</dt>
                  <dd className="font-mono text-atlassian-ink tabular-nums">{inspectedNode.line}</dd>
                </div>
              )}
              {inspectedNode.status && (
                <div className="flex justify-between gap-2">
                  <dt className="text-atlassian-muted">Status</dt>
                  <dd className="font-medium text-atlassian-ink">{inspectedNode.status}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-atlassian-muted">Incoming / Outgoing</dt>
                <dd className="font-mono text-atlassian-ink tabular-nums">
                  {inspectedConnections.incoming.length} in · {inspectedConnections.outgoing.length} out
                </dd>
              </div>
            </dl>

            {(inspectedConnections.incoming.length > 0 ||
              inspectedConnections.outgoing.length > 0) && (
              <div className="mt-2 max-h-36 overflow-y-auto border-t border-atlassian-border pt-2 text-[11px]">
                {inspectedConnections.outgoing.slice(0, 6).map((e, i) => (
                  <div key={`out-${i}`} className="truncate font-mono text-atlassian-subtle">
                    → [{e.type}] {e.target}
                  </div>
                ))}
                {inspectedConnections.incoming.slice(0, 6).map((e, i) => (
                  <div key={`in-${i}`} className="truncate font-mono text-atlassian-muted">
                    ← [{e.type}] {e.source}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
