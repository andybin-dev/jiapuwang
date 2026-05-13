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
import { AddChildDialog, AddSpouseDialog, ChildFormState, SpouseFormState } from "@/components/members/relation-dialogs";
import { MemberDetailModal } from "@/components/members/member-detail-modal";
import { MemberFormModal, MemberFormState } from "@/components/members/member-form-modal";
import { useMemberImageWorkflow } from "@/hooks/use-member-image-workflow";
import { useMemberRelationActions } from "@/hooks/use-member-relation-actions";
import { useMemberUpsertAction } from "@/hooks/use-member-upsert-action";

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
  images: Array<{
    id: string;
    fileName: string;
    fileSize: number;
    createdAt: string | Date;
  }>;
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
    images: Array<{
      id: string;
      fileName: string;
      fileSize: number;
      createdAt: string | Date;
    }>;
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
        images: node.images,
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
  const [editForm, setEditForm] = useState<MemberFormState | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const {
    selectedImageFiles,
    selectedImagePreviews,
    clearSelectedImages,
    handleImageFilesChange,
    uploadAndBindMemberImages,
    unbindMemberImage,
  } = useMemberImageWorkflow();
  const { createRelatedMember } = useMemberRelationActions();
  const { upsertMember } = useMemberUpsertAction();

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
      deathCalendar: selectedNode.deathCalendar ?? "",
      address: selectedNode.address ?? "",
      remark: selectedNode.remark ?? "",
      paternalGeneration: selectedNode.paternalGeneration == null ? "" : String(selectedNode.paternalGeneration),
    });
    clearSelectedImages();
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

    const result = await upsertMember({
      memberId: selectedNode.id,
      payload: editForm,
      failedMessage: "编辑成员失败",
    });

    if (!result.ok) {
      setPanelMessage(result.message);
      setSavingEdit(false);
      return;
    }

    let nextMessage = `成员 ${result.item.fullName} 已更新`;

    if (selectedImageFiles.length > 0) {
      const result = await uploadAndBindMemberImages(selectedNode.id);
      if (result.uploadedCount > 0) {
        nextMessage += `，已上传 ${result.uploadedCount} 张图片`;
      }
      if (result.failedNames.length > 0) {
        nextMessage += `，${result.failedNames.length} 张上传失败：${result.failedNames.join("、")}`;
      }
    }

    setEditOpen(false);
    clearSelectedImages();
    setSavingEdit(false);
    setPanelMessage(nextMessage);
    await refreshSubtree();
  }

  async function handleUnbindImageFromSelectedNode(image: { id: string; fileName: string }) {
    if (!selectedNode) {
      return;
    }

    const confirmed = window.confirm(`确认解绑图片 ${image.fileName} 吗？\n原图片文件会保留。`);
    if (!confirmed) {
      return;
    }

    const result = await unbindMemberImage(selectedNode.id, image.id);

    if (!result.ok) {
      setPanelMessage(result.message ?? "解绑图片失败");
      return;
    }

    setPanelMessage(`已解绑图片：${image.fileName}`);
    await refreshSubtree();
  }

  async function handleSubmitAddChild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedNode) {
      return;
    }

    setSavingChild(true);
    setPanelMessage(null);

    const result = await createRelatedMember({
      fromMemberId: selectedNode.id,
      relationType: childForm.relationType,
      memberPayload: {
        fullName: childForm.fullName,
        gender: childForm.gender,
        birthYearMonth: childForm.birthYearMonth,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
        paternalGeneration:
          childForm.relationType === "FATHER_OF" && selectedNode.paternalGeneration
            ? selectedNode.paternalGeneration + 1
            : null,
      },
      createMemberFailedMessage: "新增子女失败",
      createRelationFailedMessage: "子女关系创建失败",
    });

    if (!result.ok) {
      setPanelMessage(result.message);
      setSavingChild(false);
      return;
    }

    setAddChildOpen(false);
    setSavingChild(false);
    setPanelMessage(`子女 ${result.item.fullName} 已添加`);
    await refreshSubtree();
  }

  async function handleSubmitAddSpouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedNode) {
      return;
    }

    setSavingSpouse(true);
    setPanelMessage(null);

    const result = await createRelatedMember({
      fromMemberId: selectedNode.id,
      relationType: "SPOUSE_OF",
      memberPayload: {
        fullName: spouseForm.fullName,
        gender: spouseForm.gender,
        birthYearMonth: spouseForm.birthYearMonth,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
      },
      createMemberFailedMessage: "新增配偶失败",
      createRelationFailedMessage: "配偶关系创建失败",
    });

    if (!result.ok) {
      setPanelMessage(result.message);
      setSavingSpouse(false);
      return;
    }

    setAddSpouseOpen(false);
    setSavingSpouse(false);
    setPanelMessage(`配偶 ${result.item.fullName} 已添加`);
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

      <MemberDetailModal
        open={showNodeDetail && Boolean(selectedNode)}
        member={selectedNode}
        onClose={() => setShowNodeDetail(false)}
        actions={
          selectedNode ? (
            <>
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
            </>
          ) : null
        }
      />

      <MemberFormModal
        open={editOpen && Boolean(editForm)}
        editing
        formState={editForm ?? {
          fullName: "",
          gender: "UNKNOWN",
          aliveStatus: "UNKNOWN",
          birthYearMonth: "",
          birthCalendar: "SOLAR",
          deathYearMonth: "",
          deathCalendar: "",
          address: "",
          remark: "",
          paternalGeneration: "",
        }}
        isPending={savingEdit}
        selectedImageFilesCount={selectedImageFiles.length}
        selectedImagePreviews={selectedImagePreviews}
        existingImages={selectedNode?.images}
        onSubmit={handleSubmitEdit}
        onClose={() => {
          setEditOpen(false);
          clearSelectedImages();
        }}
        onFormStateChange={(next) => setEditForm(next)}
        onImageFilesChange={(event) => {
          const { oversizeNames } = handleImageFilesChange(event);
          if (oversizeNames.length > 0) {
            setPanelMessage(`以下图片超过 20MB，已跳过：${oversizeNames.join("、")}`);
          }
        }}
        onClearSelectedImages={clearSelectedImages}
        onExistingImageAction={(image) => {
          void handleUnbindImageFromSelectedNode(image);
        }}
      />

      <AddChildDialog
        open={addChildOpen}
        form={childForm}
        saving={savingChild}
        onClose={() => setAddChildOpen(false)}
        onChange={setChildForm}
        onSubmit={handleSubmitAddChild}
      />

      <AddSpouseDialog
        open={addSpouseOpen}
        form={spouseForm}
        saving={savingSpouse}
        onClose={() => setAddSpouseOpen(false)}
        onChange={setSpouseForm}
        onSubmit={handleSubmitAddSpouse}
      />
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
