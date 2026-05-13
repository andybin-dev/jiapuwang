"use client";

import "@xyflow/react/dist/style.css";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  MarkerType,
  MiniMap,
  Node,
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
  birthCalendar: "SOLAR" | "LUNAR" | null;
  deathYearMonth: string | null;
  deathCalendar: "SOLAR" | "LUNAR" | null;
  address: string | null;
  remark: string | null;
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
    birthCalendar: "SOLAR" | "LUNAR" | null;
    deathYearMonth: string | null;
    deathCalendar: "SOLAR" | "LUNAR" | null;
    address: string | null;
    remark: string | null;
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

type EditFormState = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  birthYearMonth: string;
  birthCalendar: "SOLAR" | "LUNAR";
  deathYearMonth: string;
  deathCalendar: "SOLAR" | "LUNAR";
  address: string;
  remark: string;
};

type ChildFormState = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
  relationType: "FATHER_OF" | "MOTHER_OF";
};

type SpouseFormState = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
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
        x: depth * 300,
        y: order * 120,
      },
      data: {
        fullName: node.fullName,
        gender: node.gender,
        paternalGeneration: node.paternalGeneration,
        birthYearMonth: node.birthYearMonth,
        birthCalendar: node.birthCalendar,
        deathYearMonth: node.deathYearMonth,
        deathCalendar: node.deathCalendar,
        address: node.address,
        remark: node.remark,
        aliveStatus: node.aliveStatus,
        summary: node.summary,
      },
      style: {
        borderRadius: 16,
        border: "1px solid var(--border)",
        background: "#fff",
        minWidth: 195,
        padding: "8px 10px",
        fontSize: "12px",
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
      width: 20,
      height: 20,
    },
    style: {
      stroke: "#8b4513",
      strokeWidth: 1.4,
    },
  }));

  return {
    flowNodes,
    flowEdges,
  };
}

function GenealogyTreeInner() {
  const treeSectionRef = useRef<HTMLElement | null>(null);
  const [rootId, setRootId] = useState<string | null>(null);
  const [depth, setDepth] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [treeData, setTreeData] = useState<TreeApiResponse | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showNodeDetail, setShowNodeDetail] = useState(false);
  const [panelMessage, setPanelMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [addChildOpen, setAddChildOpen] = useState(false);
  const [childForm, setChildForm] = useState<ChildFormState>({
    fullName: "",
    gender: "UNKNOWN",
    birthYearMonth: "",
    relationType: "FATHER_OF",
  });
  const [savingChild, setSavingChild] = useState(false);
  const [addSpouseOpen, setAddSpouseOpen] = useState(false);
  const [spouseForm, setSpouseForm] = useState<SpouseFormState>({
    fullName: "",
    gender: "UNKNOWN",
    birthYearMonth: "",
  });
  const [savingSpouse, setSavingSpouse] = useState(false);

  useEffect(() => {
    function syncFullscreenState() {
      setIsFullscreen(document.fullscreenElement === treeSectionRef.current);
    }

    document.addEventListener("fullscreenchange", syncFullscreenState);

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
    };
  }, []);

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
  }, [depth, reloadToken, rootId]);

  async function refreshSubtree() {
    setReloadToken((prev) => prev + 1);
  }

  async function toggleFullscreen() {
    const container = treeSectionRef.current;

    if (!container) {
      return;
    }

    if (document.fullscreenElement === container) {
      await document.exitFullscreen();
      return;
    }

    await container.requestFullscreen();
  }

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

  function openEditDialog() {
    if (!selectedNode) {
      return;
    }

    setEditForm({
      fullName: selectedNode.fullName,
      gender: selectedNode.gender,
      aliveStatus: selectedNode.aliveStatus,
      birthYearMonth: selectedNode.birthYearMonth ?? "",
      birthCalendar: selectedNode.birthCalendar ?? "SOLAR",
      deathYearMonth: selectedNode.deathYearMonth ?? "",
      deathCalendar: selectedNode.deathCalendar ?? "SOLAR",
      address: selectedNode.address ?? "",
      remark: selectedNode.remark ?? "",
    });
    setEditOpen(true);
  }

  function openAddChildDialog() {
    if (!selectedNode) {
      return;
    }

    const defaultRelation = selectedNode.gender === "FEMALE" ? "MOTHER_OF" : "FATHER_OF";

    setChildForm({
      fullName: "",
      gender: "UNKNOWN",
      birthYearMonth: "",
      relationType: defaultRelation,
    });
    setAddChildOpen(true);
  }

  function openAddSpouseDialog() {
    if (!selectedNode) {
      return;
    }

    const oppositeGender =
      selectedNode.gender === "MALE" ? "FEMALE" : selectedNode.gender === "FEMALE" ? "MALE" : "UNKNOWN";

    setSpouseForm({
      fullName: "",
      gender: oppositeGender,
      birthYearMonth: "",
    });
    setAddSpouseOpen(true);
  }

  async function handleSubmitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedNode || !editForm) {
      return;
    }

    setSavingEdit(true);
    setPanelMessage(null);

    const response = await fetch(`/api/members/${selectedNode.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(editForm),
    });

    const payload = (await response.json().catch(() => null)) as {
      item?: { fullName: string };
      message?: string;
      errors?: {
        fieldErrors?: Record<string, string[] | undefined>;
        formErrors?: string[];
      };
    } | null;

    if (!response.ok) {
      const firstFieldError = payload?.errors?.fieldErrors
        ? Object.values(payload.errors.fieldErrors).find((item) => Array.isArray(item) && item.length > 0)?.[0]
        : null;
      setPanelMessage(firstFieldError ?? payload?.errors?.formErrors?.[0] ?? payload?.message ?? "编辑成员失败");
      setSavingEdit(false);
      return;
    }

    setEditOpen(false);
    setSavingEdit(false);
    setPanelMessage(`成员 ${payload?.item?.fullName ?? ""} 已更新`);
    await refreshSubtree();
  }

  async function handleSubmitAddChild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedNode) {
      return;
    }

    setSavingChild(true);
    setPanelMessage(null);

    const createMemberResponse = await fetch("/api/members", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fullName: childForm.fullName,
        gender: childForm.gender,
        birthYearMonth: childForm.birthYearMonth,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
        paternalGeneration:
          childForm.relationType === "FATHER_OF" && selectedNode.paternalGeneration
            ? selectedNode.paternalGeneration + 1
            : null,
      }),
    });

    const createMemberPayload = (await createMemberResponse.json().catch(() => null)) as {
      item?: { id: string; fullName: string };
      message?: string;
      errors?: {
        fieldErrors?: Record<string, string[] | undefined>;
      };
    } | null;

    if (!createMemberResponse.ok || !createMemberPayload?.item) {
      const firstFieldError = createMemberPayload?.errors?.fieldErrors
        ? Object.values(createMemberPayload.errors.fieldErrors).find((item) => Array.isArray(item) && item.length > 0)?.[0]
        : null;
      setPanelMessage(firstFieldError ?? createMemberPayload?.message ?? "新增子女失败");
      setSavingChild(false);
      return;
    }

    const createRelationResponse = await fetch("/api/relations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fromMemberId: selectedNode.id,
        toMemberId: createMemberPayload.item.id,
        relationType: childForm.relationType,
      }),
    });

    const createRelationPayload = (await createRelationResponse.json().catch(() => null)) as { message?: string } | null;

    if (!createRelationResponse.ok) {
      setPanelMessage(createRelationPayload?.message ?? "子女关系创建失败");
      setSavingChild(false);
      return;
    }

    setAddChildOpen(false);
    setSavingChild(false);
    setPanelMessage(`子女 ${createMemberPayload.item.fullName} 已添加`);
    await refreshSubtree();
  }

  async function handleSubmitAddSpouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedNode) {
      return;
    }

    setSavingSpouse(true);
    setPanelMessage(null);

    const createMemberResponse = await fetch("/api/members", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fullName: spouseForm.fullName,
        gender: spouseForm.gender,
        birthYearMonth: spouseForm.birthYearMonth,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
      }),
    });

    const createMemberPayload = (await createMemberResponse.json().catch(() => null)) as {
      item?: { id: string; fullName: string };
      message?: string;
      errors?: {
        fieldErrors?: Record<string, string[] | undefined>;
      };
    } | null;

    if (!createMemberResponse.ok || !createMemberPayload?.item) {
      const firstFieldError = createMemberPayload?.errors?.fieldErrors
        ? Object.values(createMemberPayload.errors.fieldErrors).find((item) => Array.isArray(item) && item.length > 0)?.[0]
        : null;
      setPanelMessage(firstFieldError ?? createMemberPayload?.message ?? "新增配偶失败");
      setSavingSpouse(false);
      return;
    }

    const createRelationResponse = await fetch("/api/relations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fromMemberId: selectedNode.id,
        toMemberId: createMemberPayload.item.id,
        relationType: "SPOUSE_OF",
      }),
    });

    const createRelationPayload = (await createRelationResponse.json().catch(() => null)) as { message?: string } | null;

    if (!createRelationResponse.ok) {
      setPanelMessage(createRelationPayload?.message ?? "配偶关系创建失败");
      setSavingSpouse(false);
      return;
    }

    setAddSpouseOpen(false);
    setSavingSpouse(false);
    setPanelMessage(`配偶 ${createMemberPayload.item.fullName} 已添加`);
    await refreshSubtree();
  }

  return (
    <section
      ref={treeSectionRef}
      className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">家谱树</p>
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

      {panelMessage ? (
        <p className="mt-4 rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3 text-sm text-[color:var(--muted)]">
          {panelMessage}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 lg:gap-6">
        <div
          className="relative h-[430px] overflow-hidden rounded-[24px] border border-[color:var(--border)] bg-white sm:h-[560px] lg:h-[680px] data-[fullscreen=true]:h-screen data-[fullscreen=true]:rounded-none data-[fullscreen=true]:border-0"
          data-fullscreen={isFullscreen}
        >
          <button
            type="button"
            onClick={() => {
              void toggleFullscreen();
            }}
            className="absolute right-3 top-3 z-20 rounded-xl border border-[color:var(--border)] bg-white/95 px-3 py-2 text-xs font-medium text-[color:var(--foreground)] shadow-sm transition hover:border-[color:var(--accent)]"
          >
            {isFullscreen ? "退出全屏" : "全屏查看"}
          </button>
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
                padding: 0.25,
              }}
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                setShowNodeDetail(true);
              }}
              proOptions={{ hideAttribution: true }}
            >
              <MiniMap zoomable pannable className="hidden sm:block" />
              <Controls />
              <Background gap={24} color="#efe3d4" />
            </ReactFlow>
          )}
        </div>
      </div>

      {showNodeDetail && selectedNode ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
          <div className="w-full max-w-lg rounded-3xl border border-[color:var(--border)] bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-[family-name:var(--font-serif)] text-2xl">{selectedNode.fullName}</h4>
                <p className="mt-1 text-sm text-[color:var(--muted)]">
                  {genderLabel(selectedNode.gender)} · {aliveStatusLabel(selectedNode.aliveStatus)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNodeDetail(false)}
                className="text-lg text-[color:var(--muted)] hover:text-[color:var(--text)]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid gap-2 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-3">
                <p className="text-sm">父系代际：{selectedNode.paternalGeneration ?? "未定"}</p>
                <p className="text-sm">出生年月：{selectedNode.birthYearMonth ?? "未填"}
                  {selectedNode.birthCalendar ? ` (${selectedNode.birthCalendar === "SOLAR" ? "公历" : "农历"})` : ""}</p>
                <p className="text-sm">去世时间：{selectedNode.deathYearMonth ?? "未填"}
                  {selectedNode.deathCalendar ? ` (${selectedNode.deathCalendar === "SOLAR" ? "公历" : "农历"})` : ""}</p>
                <p className="text-sm">地址：{selectedNode.address ?? "未填"}</p>
                <p className="text-sm">备注：{selectedNode.remark ?? "无"}</p>
                <p className="text-sm">子女数量：{selectedNode.summary.childrenCount}</p>
                <p className="text-sm">父亲：{selectedNode.summary.fatherName ?? "未知"}</p>
                <p className="text-sm">母亲：{selectedNode.summary.motherName ?? "未知"}</p>
                <p className="text-sm">配偶：{selectedNode.summary.spouseNames.length > 0 ? selectedNode.summary.spouseNames.join("、") : "无记录"}</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    openEditDialog();
                    setShowNodeDetail(false);
                  }}
                  className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs"
                >
                  编辑成员
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openAddChildDialog();
                    setShowNodeDetail(false);
                  }}
                  className="rounded-xl bg-[color:var(--accent)] px-3 py-2 text-xs text-white"
                >
                  添加子女
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openAddSpouseDialog();
                    setShowNodeDetail(false);
                  }}
                  className="rounded-xl bg-[color:var(--accent-strong)] px-3 py-2 text-xs text-white"
                >
                  添加配偶
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {editOpen && editForm ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
          <div className="w-full max-w-lg rounded-3xl border border-[color:var(--border)] bg-white p-5">
            <h4 className="font-[family-name:var(--font-serif)] text-2xl">编辑成员</h4>
            <form onSubmit={handleSubmitEdit} className="mt-4 space-y-3">
              <label className="block text-sm text-[color:var(--muted)]">
                姓名
                <input
                  value={editForm.fullName}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, fullName: event.target.value } : prev))}
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-[color:var(--muted)]">
                  性别
                  <select
                    value={editForm.gender}
                    onChange={(event) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, gender: event.target.value as EditFormState["gender"] } : prev
                      )
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="UNKNOWN">未知</option>
                    <option value="MALE">男</option>
                    <option value="FEMALE">女</option>
                  </select>
                </label>
                <label className="block text-sm text-[color:var(--muted)]">
                  在世状态
                  <select
                    value={editForm.aliveStatus}
                    onChange={(event) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, aliveStatus: event.target.value as EditFormState["aliveStatus"] } : prev
                      )
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="UNKNOWN">未知</option>
                    <option value="ALIVE">在世</option>
                    <option value="DECEASED">已故</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-[color:var(--muted)]">
                  出生年月
                  <input
                    type="month"
                    value={editForm.birthYearMonth}
                    onChange={(event) =>
                      setEditForm((prev) => (prev ? { ...prev, birthYearMonth: event.target.value } : prev))
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm text-[color:var(--muted)]">
                  出生历法
                  <select
                    value={editForm.birthCalendar}
                    onChange={(event) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, birthCalendar: event.target.value as "SOLAR" | "LUNAR" } : prev
                      )
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="SOLAR">公历</option>
                    <option value="LUNAR">农历</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-[color:var(--muted)]">
                  去世时间
                  <input
                    type="month"
                    value={editForm.deathYearMonth}
                    onChange={(event) =>
                      setEditForm((prev) => (prev ? { ...prev, deathYearMonth: event.target.value } : prev))
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm text-[color:var(--muted)]">
                  去世历法
                  <select
                    value={editForm.deathCalendar}
                    onChange={(event) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, deathCalendar: event.target.value as "SOLAR" | "LUNAR" } : prev
                      )
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="SOLAR">公历</option>
                    <option value="LUNAR">农历</option>
                  </select>
                </label>
              </div>

              <label className="block text-sm text-[color:var(--muted)]">
                地址
                <input
                  value={editForm.address}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, address: event.target.value } : prev))}
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                />
              </label>

              <label className="block text-sm text-[color:var(--muted)]">
                备注
                <textarea
                  value={editForm.remark}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, remark: event.target.value } : prev))}
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  rows={3}
                />
              </label>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-[color:var(--accent)] px-4 py-2 text-sm text-white disabled:opacity-60"
                >
                  {savingEdit ? "保存中..." : "保存"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {addChildOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
          <div className="w-full max-w-lg rounded-3xl border border-[color:var(--border)] bg-white p-5">
            <h4 className="font-[family-name:var(--font-serif)] text-2xl">添加子女</h4>
            <form onSubmit={handleSubmitAddChild} className="mt-4 space-y-3">
              <label className="block text-sm text-[color:var(--muted)]">
                子女姓名
                <input
                  required
                  value={childForm.fullName}
                  onChange={(event) => setChildForm((prev) => ({ ...prev, fullName: event.target.value }))}
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-[color:var(--muted)]">
                  子女性别
                  <select
                    value={childForm.gender}
                    onChange={(event) =>
                      setChildForm((prev) => ({ ...prev, gender: event.target.value as ChildFormState["gender"] }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="UNKNOWN">未知</option>
                    <option value="MALE">男</option>
                    <option value="FEMALE">女</option>
                  </select>
                </label>

                <label className="block text-sm text-[color:var(--muted)]">
                  关系类型
                  <select
                    value={childForm.relationType}
                    onChange={(event) =>
                      setChildForm((prev) => ({
                        ...prev,
                        relationType: event.target.value as ChildFormState["relationType"],
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="FATHER_OF">父子关系</option>
                    <option value="MOTHER_OF">母子关系</option>
                  </select>
                </label>
              </div>

              <label className="block text-sm text-[color:var(--muted)]">
                出生年月（可选）
                <input
                  type="month"
                  value={childForm.birthYearMonth}
                  onChange={(event) => setChildForm((prev) => ({ ...prev, birthYearMonth: event.target.value }))}
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                />
              </label>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddChildOpen(false)}
                  className="rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingChild}
                  className="rounded-xl bg-[color:var(--accent)] px-4 py-2 text-sm text-white disabled:opacity-60"
                >
                  {savingChild ? "提交中..." : "新增子女"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {addSpouseOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
          <div className="w-full max-w-lg rounded-3xl border border-[color:var(--border)] bg-white p-5">
            <h4 className="font-[family-name:var(--font-serif)] text-2xl">添加配偶</h4>
            <form onSubmit={handleSubmitAddSpouse} className="mt-4 space-y-3">
              <label className="block text-sm text-[color:var(--muted)]">
                配偶姓名
                <input
                  required
                  value={spouseForm.fullName}
                  onChange={(event) => setSpouseForm((prev) => ({ ...prev, fullName: event.target.value }))}
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-[color:var(--muted)]">
                  配偶性别
                  <select
                    value={spouseForm.gender}
                    onChange={(event) =>
                      setSpouseForm((prev) => ({ ...prev, gender: event.target.value as SpouseFormState["gender"] }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    <option value="UNKNOWN">未知</option>
                    <option value="MALE">男</option>
                    <option value="FEMALE">女</option>
                  </select>
                </label>

                <label className="block text-sm text-[color:var(--muted)]">
                  出生年月（可选）
                  <input
                    type="month"
                    value={spouseForm.birthYearMonth}
                    onChange={(event) => setSpouseForm((prev) => ({ ...prev, birthYearMonth: event.target.value }))}
                    className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddSpouseOpen(false)}
                  className="rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingSpouse}
                  className="rounded-xl bg-[color:var(--accent-strong)] px-4 py-2 text-sm text-white disabled:opacity-60"
                >
                  {savingSpouse ? "提交中..." : "新增配偶"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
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
