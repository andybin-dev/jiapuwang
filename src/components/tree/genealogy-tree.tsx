"use client";

import "@xyflow/react/dist/style.css";

import { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  Node,
  Edge,
  Position,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";

type TreeNodeData = {
  label?: string;
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  paternalGeneration: number | null;
  birthYearMonth: string | null;
  address: string | null;
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  summary: {
    fatherName: string | null;
    motherName: string | null;
    spouseNames: string[];
    childrenCount: number;
  };
};

type TreeApiResponse = {
  rootId: string;
  depth: number;
  nodes: Array<{
    id: string;
    fullName: string;
    gender: "MALE" | "FEMALE" | "UNKNOWN";
    paternalGeneration: number | null;
    birthYearMonth: string | null;
    address: string | null;
    aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
    summary: {
      fatherName: string | null;
      motherName: string | null;
      spouseNames: string[];
      childrenCount: number;
    };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    relationType: "FATHER_OF" | "MOTHER_OF" | "SPOUSE_OF";
  }>;
};

type RootResponse = {
  root: {
    id: string;
    fullName: string;
    paternalGeneration: number | null;
    createdAt: string;
  } | null;
};

function genderLabel(value: TreeNodeData["gender"]) {
  if (value === "MALE") return "男";
  if (value === "FEMALE") return "女";
  return "未知";
}

function aliveStatusLabel(value: TreeNodeData["aliveStatus"]) {
  if (value === "ALIVE") return "在世";
  if (value === "DECEASED") return "已故";
  return "未知";
}

function layoutTreeNodes(rawNodes: TreeApiResponse["nodes"], rawEdges: TreeApiResponse["edges"], rootId: string) {
  const childrenByParent = new Map<string, string[]>();

  for (const edge of rawEdges) {
    if (!childrenByParent.has(edge.source)) {
      childrenByParent.set(edge.source, []);
    }

    childrenByParent.get(edge.source)?.push(edge.target);
  }

  const depthById = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift();

    if (!current || depthById.has(current.id)) {
      continue;
    }

    depthById.set(current.id, current.depth);

    const children = childrenByParent.get(current.id) ?? [];

    for (const childId of children) {
      queue.push({ id: childId, depth: current.depth + 1 });
    }
  }

  const unplacedNodes = rawNodes.filter((item) => !depthById.has(item.id));
  const nextDepth = depthById.size === 0 ? 0 : Math.max(...depthById.values()) + 1;

  unplacedNodes.forEach((item, index) => {
    depthById.set(item.id, nextDepth + index);
  });

  const idsByDepth = new Map<number, string[]>();

  for (const node of rawNodes) {
    const depth = depthById.get(node.id) ?? 0;
    if (!idsByDepth.has(depth)) {
      idsByDepth.set(depth, []);
    }
    idsByDepth.get(depth)?.push(node.id);
  }

  const flowNodes: Array<Node<TreeNodeData>> = rawNodes.map((node) => {
    const depth = depthById.get(node.id) ?? 0;
    const siblings = idsByDepth.get(depth) ?? [];
    const order = siblings.indexOf(node.id);

    return {
      id: node.id,
      type: "default",
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      position: {
        x: depth * 320,
        y: order * 130,
      },
      data: {
        fullName: node.fullName,
        gender: node.gender,
        paternalGeneration: node.paternalGeneration,
        birthYearMonth: node.birthYearMonth,
        address: node.address,
        aliveStatus: node.aliveStatus,
        summary: node.summary,
      },
      style: {
        borderRadius: 16,
        border: "1px solid var(--border)",
        background: "#fff",
        minWidth: 220,
        padding: "10px 12px",
      },
    };
  });

  const flowEdges: Array<Edge> = rawEdges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: "smoothstep",
    animated: false,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: "#8b4513",
      width: 22,
      height: 22,
    },
    style: {
      stroke: "#8b4513",
      strokeWidth: 1.5,
    },
  }));

  return {
    flowNodes,
    flowEdges,
  };
}

function GenealogyTreeInner() {
  const [rootId, setRootId] = useState<string | null>(null);
  const [depth, setDepth] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [treeData, setTreeData] = useState<TreeApiResponse | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function initRoot() {
      setLoading(true);
      setError(null);

      const response = await fetch("/api/tree/root", { method: "GET" });
      const payload = (await response.json().catch(() => null)) as RootResponse | null;

      if (!active) {
        return;
      }

      if (!response.ok) {
        setError("根节点加载失败，请检查登录状态。");
        setLoading(false);
        return;
      }

      if (!payload?.root) {
        setError("当前没有成员数据，无法生成家谱树。");
        setLoading(false);
        return;
      }

      setRootId(payload.root.id);
    }

    initRoot();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!rootId) {
      return;
    }

    let active = true;

    async function loadSubtree() {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tree/subtree/${rootId}?depth=${depth}`, { method: "GET" });
      const payload = (await response.json().catch(() => null)) as TreeApiResponse | null;

      if (!active) {
        return;
      }

      if (!response.ok || !payload) {
        setError("家谱树数据加载失败。");
        setLoading(false);
        return;
      }

      setTreeData(payload);
      setSelectedNodeId((prev) => {
        if (!prev) {
          return payload.rootId;
        }

        return payload.nodes.some((node) => node.id === prev) ? prev : payload.rootId;
      });

      setLoading(false);
    }

    loadSubtree();

    return () => {
      active = false;
    };
  }, [rootId, depth]);

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!treeData) {
      return { flowNodes: [] as Array<Node<TreeNodeData>>, flowEdges: [] as Array<Edge> };
    }

    return layoutTreeNodes(treeData.nodes, treeData.edges, treeData.rootId);
  }, [treeData]);

  const selectedNode = useMemo(() => {
    if (!treeData || !selectedNodeId) {
      return null;
    }

    return treeData.nodes.find((item) => item.id === selectedNodeId) ?? null;
  }, [treeData, selectedNodeId]);

  return (
    <section className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_18px_70px_rgba(92,47,18,0.05)]">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">家谱树</p>
          <h3 className="mt-2 font-[family-name:var(--font-serif)] text-3xl">父系主线可视化浏览</h3>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            当前支持按层级加载父系子树，并在节点详情中展示母亲与配偶信息。
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-sm text-[color:var(--muted)]" htmlFor="tree-depth">
            展开深度
          </label>
          <select
            id="tree-depth"
            value={depth}
            onChange={(event) => setDepth(Number(event.target.value))}
            className="rounded-xl border border-[color:var(--border)] bg-white px-3 py-2 text-sm"
          >
            {[2, 3, 4, 5, 6, 7, 8].map((value) => (
              <option key={value} value={value}>
                {value} 层
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <p className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="h-[680px] overflow-hidden rounded-[28px] border border-[color:var(--border)] bg-white">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-[color:var(--muted)]">家谱树加载中...</div>
          ) : (
            <ReactFlow
              nodes={flowNodes.map((node) => ({
                ...node,
                data: {
                  ...node.data,
                  label: `${node.data.fullName}\n${node.data.paternalGeneration ? `${node.data.paternalGeneration} 代` : "代际未定"}`,
                },
              }))}
              edges={flowEdges}
              fitView
              fitViewOptions={{
                padding: 0.3,
              }}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
              proOptions={{ hideAttribution: true }}
            >
              <MiniMap zoomable pannable />
              <Controls />
              <Background gap={24} color="#efe3d4" />
            </ReactFlow>
          )}
        </div>

        <aside className="rounded-[28px] border border-[color:var(--border)] bg-white p-5">
          <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">节点详情</p>
          {selectedNode ? (
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <h4 className="font-[family-name:var(--font-serif)] text-2xl">{selectedNode.fullName}</h4>
                <p className="mt-1 text-[color:var(--muted)]">{genderLabel(selectedNode.gender)} · {aliveStatusLabel(selectedNode.aliveStatus)}</p>
              </div>

              <div className="grid gap-2 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
                <p>父系代际：{selectedNode.paternalGeneration ?? "未定"}</p>
                <p>出生年月：{selectedNode.birthYearMonth ?? "未填"}</p>
                <p>地址：{selectedNode.address ?? "未填"}</p>
              </div>

              <div className="grid gap-2 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
                <p>父亲：{selectedNode.summary.fatherName ?? "未知"}</p>
                <p>母亲：{selectedNode.summary.motherName ?? "未知"}</p>
                <p>配偶：{selectedNode.summary.spouseNames.length > 0 ? selectedNode.summary.spouseNames.join("、") : "无记录"}</p>
                <p>子女数量：{selectedNode.summary.childrenCount}</p>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--muted)]">点击左侧节点查看成员详情。</p>
          )}
        </aside>
      </div>
    </section>
  );
}

export function GenealogyTree() {
  return (
    <ReactFlowProvider>
      <GenealogyTreeInner />
    </ReactFlowProvider>
  );
}
