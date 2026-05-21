"use client";

import Tree from "react-d3-tree";
import type { CustomNodeElementProps, RawNodeDatum } from "react-d3-tree";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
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

type CollapsibleTreeNode = RawNodeDatum & {
  collapsed?: boolean;
  children?: CollapsibleTreeNode[];
};

type MemberNodeKind = "MEMBER" | "SPOUSE";

type CollapsibleTreeNodeWithKind = CollapsibleTreeNode & {
  attributes?: (NonNullable<CollapsibleTreeNode["attributes"]> & { nodeKind?: MemberNodeKind }) | undefined;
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

function aliveStatusLabel(value: TreeNodeData["aliveStatus"]) {
  if (value === "ALIVE") return "在世";
  if (value === "DECEASED") return "已故";
  return "未知";
}

function buildTreeHierarchy(treeData: TreeApiResponse | null): CollapsibleTreeNodeWithKind | null {
  if (!treeData) {
    return null;
  }

  const nodesById = new Map(treeData.nodes.map((item) => [item.id, item]));
  const childrenByParent = new Map<string, string[]>();
  const spousesByMember = new Map<string, string[]>();

  const parentEdges = treeData.edges.filter((edge) => edge.relationType === "FATHER_OF" || edge.relationType === "MOTHER_OF");
  const spouseEdges = treeData.edges.filter((edge) => edge.relationType === "SPOUSE_OF");

  for (const edge of parentEdges) {
    if (!childrenByParent.has(edge.source)) {
      childrenByParent.set(edge.source, []);
    }

    childrenByParent.get(edge.source)?.push(edge.target);
  }

  for (const edge of spouseEdges) {
    if (!spousesByMember.has(edge.source)) {
      spousesByMember.set(edge.source, []);
    }
    spousesByMember.get(edge.source)?.push(edge.target);

    if (!spousesByMember.has(edge.target)) {
      spousesByMember.set(edge.target, []);
    }
    spousesByMember.get(edge.target)?.push(edge.source);
  }

  const visited = new Set<string>();

  function buildNode(id: string, kind: MemberNodeKind = "MEMBER"): CollapsibleTreeNodeWithKind {
    if (visited.has(id)) {
      return { name: "循环引用", collapsed: false };
    }

    const node = nodesById.get(id);

    if (!node) {
      return { name: "未知成员", collapsed: false };
    }

    visited.add(id);

    const generation = node.paternalGeneration != null ? `${node.paternalGeneration}代` : "代际未定";
    const birth = node.birthYearMonth ?? "出生未知";
    const death = node.deathYearMonth ?? (node.aliveStatus === "ALIVE" ? "在世" : "逝世未知");
    const spouses = node.summary.spouseNames.length > 0 ? node.summary.spouseNames.join("、") : "无";

    const children = (childrenByParent.get(id) ?? []).map((childId) => buildNode(childId, "MEMBER"));

    return {
      name: node.fullName,
      attributes: {
        memberId: node.id,
        nodeKind: kind,
        generation,
        aliveStatus: aliveStatusLabel(node.aliveStatus),
        birth,
        death,
        spouses,
        childrenCount: node.summary.childrenCount,
      },
      collapsed: false,
      children: children.length > 0 ? children : undefined,
    };
  }

  return buildNode(treeData.rootId);
}

function renderTreeNode(
  props: CustomNodeElementProps & {
    onToggleNode?: (memberId: string) => void;
    onSelectNode?: (memberId: string) => void;
  },
) {
  const { nodeDatum, onToggleNode, onSelectNode } = props;
  const enhancedNodeDatum = nodeDatum as CollapsibleTreeNode;
  const memberId = nodeDatum.attributes?.memberId as string | undefined;
  const nodeKind = nodeDatum.attributes?.nodeKind as MemberNodeKind | undefined;
  const spouses = nodeDatum.attributes?.spouses as string | undefined;
  const hasChildren = Number(nodeDatum.attributes?.childrenCount ?? 0) > 0;
  const isCollapsed = Boolean(enhancedNodeDatum.collapsed);

  const spouseNames = spouses && spouses !== "无" ? spouses.split("、") : [];

  return (
    <g>
      {/* Main member node */}
      <g
        onClick={() => {
          if (memberId && onSelectNode) {
            onSelectNode(memberId);
          }
        }}
        style={{ cursor: memberId ? 'pointer' : 'default' }}
      >
        <rect
          x={-32}
          y={-58}
          width={64}
          height={116}
          rx={12}
          ry={12}
          fill={nodeKind === "SPOUSE" ? "#fff7ed" : "#fff"}
          stroke={nodeKind === "SPOUSE" ? "#f59e0b" : "#8b4513"}
          strokeWidth={1.2}
        />
        <foreignObject x={-30} y={-56} width={60} height={110}>
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "0 2px",
              boxSizing: "border-box",
              fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
              fontSize: 14,
              fontWeight: 700,
              color: "#1f1f1f",
              lineHeight: 1.1,
              writingMode: "vertical-rl",
              textOrientation: "upright",
              whiteSpace: "nowrap",
            }}
          >
            {nodeDatum.name}
          </div>
        </foreignObject>
        {hasChildren ? (
          <g
            transform="translate(-11,44)"
            onClick={(event) => {
              event.stopPropagation();
              if (memberId && onToggleNode) {
                onToggleNode(memberId);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <rect x={0} y={0} width={24} height={24} rx={8} ry={8} fill="#f8fafc" stroke="#cbd5e1" strokeWidth={1} />
            <text
              x={12}
              y={15}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#1f2937"
              style={{ userSelect: "none" }}
            >
              {isCollapsed ? "+" : "-"}
            </text>
          </g>
        ) : null}
      </g>

      {/* Spouse nodes */}
      {spouseNames.map((spouseName, index) => (
        <g key={spouseName} transform={`translate(${80 + index * 70}, 0)`}>
          <rect x={-32} y={-46} width={64} height={92} rx={12} ry={12} fill="#fff7ed" stroke="#f59e0b" strokeWidth={1.2} />
          <foreignObject x={-30} y={-44} width={60} height={86}>
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                padding: "0 2px",
                boxSizing: "border-box",
                fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
                fontSize: 12,
                fontWeight: 600,
                color: "#92400e",
                lineHeight: 1.1,
                writingMode: "vertical-rl",
                textOrientation: "upright",
                whiteSpace: "nowrap",
              }}
            >
              {spouseName}
            </div>
          </foreignObject>
        </g>
      ))}
    </g>
  );
}

type MemberOption = {
  id: string;
  fullName: string;
  paternalGeneration: number | null;
};

function GenealogyTreeInner() {
  const treeSectionRef = useRef<HTMLElement | null>(null);
  const [autoRootId, setAutoRootId] = useState<string | null>(null);
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [allMembers, setAllMembers] = useState<MemberOption[]>([]);
  const [depth, setDepth] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [treeData, setTreeData] = useState<TreeApiResponse | null>(null);
  const [collapsedNodeIds, setCollapsedNodeIds] = useState<Set<string>>(new Set());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showNodeDetail, setShowNodeDetail] = useState(false);
  const [panelMessage, setPanelMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [treeSize, setTreeSize] = useState({ width: 0, height: 0 });
  const treeCanvasRef = useRef<HTMLDivElement | null>(null);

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
    if (!treeCanvasRef.current) {
      return;
    }

    function updateSize() {
      const current = treeCanvasRef.current;
      if (!current) {
        return;
      }

      const rect = current.getBoundingClientRect();
      setTreeSize({ width: rect.width, height: rect.height });
    }

    updateSize();

    const observer = new ResizeObserver(() => {
      updateSize();
    });

    const current = treeCanvasRef.current;
    if (current) {
      observer.observe(current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function initRoot() {
      setLoading(true);
      setError(null);

      const [rootResponse, membersResponse] = await Promise.all([
        fetch("/api/tree/root", { method: "GET" }),
        fetch("/api/members?pageSize=100", { method: "GET" }),
      ]);

      const rootPayload = (await rootResponse.json().catch(() => null)) as RootResponse | null;
      const membersPayload = (await membersResponse.json().catch(() => null)) as {
        items: Array<{ id: string; fullName: string; paternalGeneration: number | null }>;
      } | null;

      if (!active) {
        return;
      }

      if (!rootResponse.ok) {
        setError("根节点加载失败，请检查登录状态。");
        setLoading(false);
        return;
      }

      if (!rootPayload?.root) {
        setError("当前没有成员数据，无法生成家谱树。");
        setLoading(false);
        return;
      }

      if (membersPayload?.items) {
        setAllMembers(membersPayload.items);
      }

      setAutoRootId(rootPayload.root.id);
      setSelectedRootId(rootPayload.root.id);
    }

    initRoot();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRootId) {
      return;
    }

    let active = true;

    async function loadSubtree() {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tree/subtree/${selectedRootId}?depth=${depth}`, { method: "GET" });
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
  }, [depth, reloadToken, selectedRootId]);

  async function refreshSubtree() {
    setReloadToken((prev) => prev + 1);

    const response = await fetch("/api/tree/root", { method: "GET" });
    const payload = (await response.json().catch(() => null)) as RootResponse | null;

    if (response.ok && payload?.root) {
      setAutoRootId(payload.root.id);
      // Only update selected root if user hasn't manually picked a different one
      setSelectedRootId((prev) => (prev && prev !== payload.root.id ? prev : payload.root.id));
    }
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

  const treeHierarchy = useMemo(() => buildTreeHierarchy(treeData), [treeData]);

  const visibleTreeHierarchy = useMemo<CollapsibleTreeNode | undefined>(() => {
    if (!treeHierarchy) {
      return undefined;
    }

    function applyCollapse(node: CollapsibleTreeNode): CollapsibleTreeNode {
      const memberId = node.attributes?.memberId as string | undefined;
      const collapsed = Boolean(memberId && collapsedNodeIds.has(memberId));

      return {
        ...node,
        collapsed,
        children: collapsed ? undefined : node.children?.map(applyCollapse),
      };
    }

    return applyCollapse(treeHierarchy);
  }, [treeHierarchy, collapsedNodeIds]);

  const selectedNode = useMemo(() => {
    if (!treeData || !selectedNodeId) {
      return null;
    }

    return treeData.nodes.find((item) => item.id === selectedNodeId) ?? null;
  }, [treeData, selectedNodeId]);

  const treeTranslate = useMemo(() => {
    const containerWidth = treeSize.width > 0 ? treeSize.width : typeof window !== "undefined" ? window.innerWidth : 0;
    return {
      x: containerWidth > 0 ? Math.round(containerWidth / 2) : 0,
      y: treeSize.height > 0 ? 60 : 0,
    };
  }, [treeSize.width, treeSize.height]);

  const treeKey = useMemo(
    () => `tree-${treeData?.rootId ?? "empty"}-${treeSize.width}-${treeSize.height}`,
    [treeData?.rootId, treeSize.width, treeSize.height],
  );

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
        paternalGeneration: selectedNode.paternalGeneration,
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

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm text-[color:var(--muted)]" htmlFor="tree-root-select">
            根节点
          </label>
          <select
            id="tree-root-select"
            value={selectedRootId ?? ""}
            onChange={(event) => {
              const newRootId = event.target.value;
              if (newRootId && newRootId !== selectedRootId) {
                setSelectedRootId(newRootId);
              }
            }}
            className="rounded-xl border border-[color:var(--border)] bg-white px-3 py-2 text-sm max-w-[200px] truncate"
          >
            {allMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}
                {member.id === autoRootId ? "（推荐）" : ""}
              </option>
            ))}
          </select>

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
            <div ref={treeCanvasRef} className="h-full w-full">
              {treeHierarchy ? (
                <Tree
                  key={treeKey}
                  data={visibleTreeHierarchy}
                  orientation="vertical"
                  translate={treeTranslate}
                  dimensions={treeSize}
                  collapsible={false}
                  zoomable
                  draggable
                  nodeSize={{ x: 150, y: 134 }}
                  separation={{ siblings: 1.2, nonSiblings: 2 }}
                  pathFunc="step"
                  renderCustomNodeElement={(props) =>
                    renderTreeNode({
                      ...props,
                      onToggleNode: (memberId: string) => {
                        setCollapsedNodeIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(memberId)) {
                            next.delete(memberId);
                          } else {
                            next.add(memberId);
                          }
                          return next;
                        });
                      },
                      onSelectNode: (memberId: string) => {
                        setSelectedNodeId(String(memberId));
                        setShowNodeDetail(true);
                      },
                    })
                  }
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-[color:var(--muted)]">无可显示的家谱节点。</div>
              )}
            </div>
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
  return <GenealogyTreeInner />;
}
