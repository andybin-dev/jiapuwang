"use client";

import { Graph, type GraphOptions, type NodeData, type EdgeData, treeToGraphData } from "@antv/g6";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AddChildDialog, AddSpouseDialog, ChildFormState, SpouseFormState } from "@/components/members/relation-dialogs";
import { MemberDetailModal } from "@/components/members/member-detail-modal";
import { MemberFormModal, MemberFormState } from "@/components/members/member-form-modal";
import { useMemberImageWorkflow } from "@/hooks/use-member-image-workflow";
import { useMemberRelationActions } from "@/hooks/use-member-relation-actions";
import { useMemberUpsertAction } from "@/hooks/use-member-upsert-action";

// ---- Types (kept from original) ----

type TreeNodeData = {
  label?: string;
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  paternalGeneration: number | null;
  birthOrder: number | null;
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
    birthOrder: number | null;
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

// ---- Build G6 tree data from tree API response ----

interface G6TreeNode {
  id: string;
  data?: Record<string, unknown>;
  children?: G6TreeNode[];
}

function buildG6TreeData(treeData: TreeApiResponse): {
  treeRoot: G6TreeNode;
  spouseEdges: Array<{ id: string; source: string; target: string }>;
} {
  const nodesById = new Map(treeData.nodes.map((n) => [n.id, n]));

  // Compute root's paternalGeneration for relative display offset
  const rootNode = nodesById.get(treeData.rootId);
  const rootGeneration = rootNode?.paternalGeneration ?? null;

  const parentEdges = treeData.edges.filter(
    (e) => e.relationType === "FATHER_OF" || e.relationType === "MOTHER_OF",
  );
  const spouseEdges = treeData.edges.filter((e) => e.relationType === "SPOUSE_OF");

  const childrenByParent = new Map<string, string[]>();
  for (const edge of parentEdges) {
    if (!childrenByParent.has(edge.source)) childrenByParent.set(edge.source, []);
    childrenByParent.get(edge.source)!.push(edge.target);
  }

  const spouseOf = new Map<string, string[]>();
  for (const edge of spouseEdges) {
    if (!spouseOf.has(edge.source)) spouseOf.set(edge.source, []);
    spouseOf.get(edge.source)!.push(edge.target);
    if (!spouseOf.has(edge.target)) spouseOf.set(edge.target, []);
    spouseOf.get(edge.target)!.push(edge.source);
  }

  const visited = new Set<string>();
  const extraSpouseEdges: Array<{ id: string; source: string; target: string }> = [];

  function buildNodeData(memberId: string) {
    const node = nodesById.get(memberId);
    if (!node) return {};
    const sIds = spouseOf.get(memberId) ?? [];
    const sNames = sIds.map((sid) => nodesById.get(sid)?.fullName).filter(Boolean) as string[];
    // Convert name to vertical text by inserting newlines between characters
    const name = node.fullName;
    const verticalName = Array.from(name).join("\n");
    // Compute generation relative to the selected root node
    const relativeGen =
      node.paternalGeneration != null && rootGeneration != null
        ? node.paternalGeneration - rootGeneration
        : null;
    return {
      memberId: node.id,
      fullName: verticalName,
      gender: node.gender,
      generation: relativeGen,
      birthOrder: node.birthOrder,
      hasChildren: childrenByParent.has(node.id),
      spouseNames: sNames,
      childrenCount: node.summary.childrenCount,
      aliveStatus: aliveStatusLabel(node.aliveStatus),
      birth: node.birthYearMonth ?? "",
      death: node.aliveStatus === "ALIVE" ? "" : (node.deathYearMonth ?? ""),
    };
  }

  function buildNode(id: string): G6TreeNode | G6TreeNode[] {
    if (visited.has(id)) return { id: `${id}-dup` };
    visited.add(id);

    const node = nodesById.get(id);
    if (!node) return { id };

    // Build biological children recursively (may expand into arrays if child has spouses)
    const childIds = childrenByParent.get(id) ?? [];
    // Sort children by birthOrder (lower = older = left side)
    const sortedChildIds = [...childIds].sort((a, b) => {
      const nodeA = nodesById.get(a);
      const nodeB = nodesById.get(b);
      const orderA = nodeA?.birthOrder ?? Infinity;
      const orderB = nodeB?.birthOrder ?? Infinity;
      return orderA - orderB;
    });
    const bioChildren = sortedChildIds.flatMap((cid) => {
      const result = buildNode(cid);
      return Array.isArray(result) ? result : [result];
    });

    // Find unvisited spouses
    const sIds = spouseOf.get(id) ?? [];
    const unvisitedSpouses = sIds.filter((sid) => !visited.has(sid) && nodesById.has(sid));

    // Main member node (carries its biological children)
    const mainNode: G6TreeNode = {
      id: node.id,
      data: buildNodeData(node.id),
      children: bioChildren.length > 0 ? bioChildren : undefined,
    };

    if (unvisitedSpouses.length === 0) {
      return mainNode;
    }

    // Build spouse nodes as siblings at the same level
    const spouseNodes: G6TreeNode[] = unvisitedSpouses.map((sid) => {
      visited.add(sid);
      const sNode = nodesById.get(sid)!;
      // Record horizontal spouse edge (main member ↔ spouse)
      extraSpouseEdges.push({
        id: `spouse-${node.id}-${sid}`,
        source: node.id,
        target: sid,
      });
      return {
        id: sNode.id,
        data: { ...buildNodeData(sNode.id), isSpouse: true },
      };
    });

    // Return main member + spouses as sibling array
    return [mainNode, ...spouseNodes];
  }

  const rootResult = buildNode(treeData.rootId);
  // If root has spouses, wrap in an invisible virtual root so the tree still has a single root
  const treeRoot: G6TreeNode = Array.isArray(rootResult)
    ? { id: "virtual-root", data: { nodeType: "virtual-root" }, children: rootResult }
    : rootResult;

  return { treeRoot, spouseEdges: extraSpouseEdges };
}

type MemberOption = {
  id: string;
  fullName: string;
  paternalGeneration: number | null;
};

function GenealogyTreeInner() {
  const treeSectionRef = useRef<HTMLElement | null>(null);
  const treeContainerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<Graph | null>(null);
  // Mirror selectedNodeId into a ref so the graph effect can read it without
  // adding it as a dependency (which would trigger unwanted hot-updates on click).
  const selectedNodeIdRef = useRef<string | null>(null);

  const [autoRootId, setAutoRootId] = useState<string | null>(null);
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [allMembers, setAllMembers] = useState<MemberOption[]>([]);
  const [depth, setDepth] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [treeData, setTreeData] = useState<TreeApiResponse | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  // Keep the ref in sync so the graph effect can read selectedNodeId without depending on it
  useEffect(() => { selectedNodeIdRef.current = selectedNodeId; }, [selectedNodeId]);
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
    birthOrder: "",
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

  // Root selector search state
  const [rootSearchQuery, setRootSearchQuery] = useState("");
  const [rootDropdownOpen, setRootDropdownOpen] = useState(false);
  const rootDropdownRef = useRef<HTMLDivElement | null>(null);

  // Filtered members for root selector
  const filteredRootMembers = useMemo(() => {
    const query = rootSearchQuery.trim().toLowerCase();
    if (!query) return allMembers;
    return allMembers.filter((m) => m.fullName.toLowerCase().includes(query));
  }, [allMembers, rootSearchQuery]);

  // Close root dropdown on outside click
  useEffect(() => {
    if (!rootDropdownOpen) return;
    function handleClick(e: MouseEvent) {
      if (rootDropdownRef.current && !rootDropdownRef.current.contains(e.target as Node)) {
        setRootDropdownOpen(false);
        setRootSearchQuery("");
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [rootDropdownOpen]);

  // Fullscreen state sync - also listen for Escape to exit
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    }
    function syncFullscreenState() {
      // If browser fullscreen was exited externally, also exit our state
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    }
    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  // Lock body scroll when CSS fullscreen is active (prevents background scrolling on mobile)
  useEffect(() => {
    if (!isFullscreen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isFullscreen]);

  // Initialize: load root and members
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

      if (!active) return;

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
    return () => { active = false; };
  }, []);

  // Load subtree data
  useEffect(() => {
    if (!selectedRootId) return;

    let active = true;

    async function loadSubtree() {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tree/subtree/${selectedRootId}?depth=${depth}`, { method: "GET" });
      const payload = (await response.json().catch(() => null)) as TreeApiResponse | null;

      if (!active) return;

      if (!response.ok || !payload) {
        setError("家谱树数据加载失败。");
        setLoading(false);
        return;
      }

      setTreeData(payload);
      setSelectedNodeId((prev) => {
        if (!prev) return payload.rootId;
        return payload.nodes.some((node) => node.id === prev) ? prev : payload.rootId;
      });
      setLoading(false);
    }

    loadSubtree();
    return () => { active = false; };
  }, [depth, reloadToken, selectedRootId]);

  // ---- G6 Graph lifecycle: create on first data, hot-update thereafter ----
  useEffect(() => {
    if (!treeContainerRef.current || !treeData) return;

    const { treeRoot, spouseEdges } = buildG6TreeData(treeData);
    const graphData = treeToGraphData(treeRoot);

    // Add spouse edges as extra edges to the graph
    if (graphData.edges && spouseEdges.length > 0) {
      for (const spouseEdge of spouseEdges) {
        graphData.edges.push({
          id: spouseEdge.id,
          source: spouseEdge.source,
          target: spouseEdge.target,
          data: { relationType: "SPOUSE_OF" },
        });
      }
    }

    // Hide tree edges that point to spouse nodes (parent → daughter/son-in-law)
    if (graphData.edges && graphData.nodes) {
      for (const edge of graphData.edges) {
        if (edge.data?.relationType === "SPOUSE_OF") continue;
        const targetNode = graphData.nodes.find((n) => n.id === edge.target);
        if (targetNode?.data?.isSpouse) {
          edge.data = { ...edge.data, hidden: true };
        }
      }
    }

    // Hot update: if graph already exists, swap data, re-render, then re-focus on the active node
    if (graphRef.current) {
      // Capture the currently-selected node via ref (avoids adding selectedNodeId as dep)
      const focusNodeId = selectedNodeIdRef.current;

      graphRef.current.setData(graphData);
      graphRef.current.render().then(() => {
        // Re-center on the previously-selected node (if any) to restore context
        if (focusNodeId && graphRef.current) {
          graphRef.current.focusElement(focusNodeId, false);
        }
      }).catch(() => {
        setError("家谱树渲染失败。");
      });
      return;
    }

    // First render: create graph from scratch (without autoFit — we handle it manually)
    const graph = new Graph({
      container: treeContainerRef.current,
      width: treeContainerRef.current.clientWidth,
      height: treeContainerRef.current.clientHeight,
      data: graphData,
      node: {
        type: "rect",
        style: (d: NodeData) => {
          if (d.data?.nodeType === "virtual-root") {
            return {
              size: [1, 1],
              fill: "transparent",
              stroke: "transparent",
              lineWidth: 0,
              labelText: "",
            };
          }
          const gender = (d.data?.gender as string) ?? "UNKNOWN";
          const gen = d.data?.generation as number | null;
          const birthOrder = d.data?.birthOrder as number | null;
          const isFemale = gender === "FEMALE";
          const isMale = gender === "MALE";
          const badgesList: Array<{
            text: string;
            placement: string;
            fontSize: number;
            fill: string;
            backgroundFill: string;
            backgroundRadius: number;
            padding: [number, number];
            offsetX: number;
            offsetY: number;
          }> = [];
          if (gen != null) {
            badgesList.push({
              text: `${gen}`,
              placement: "right-top",
              fontSize: 9,
              fill: "#fff",
              backgroundFill: "#8b4513",
              backgroundRadius: 6,
              padding: [1, 4],
              offsetX: -2,
              offsetY: -2,
            });
          }
          if (birthOrder != null) {
            badgesList.push({
              text: `${birthOrder}`,
              placement: "left-top",
              fontSize: 9,
              fill: "#fff",
              backgroundFill: "#d97706",
              backgroundRadius: 6,
              padding: [1, 4],
              offsetX: 2,
              offsetY: -2,
            });
          }
          return {
            size: [30, 96],
            radius: 8,
            fill: isFemale ? "#fdf2f8" : isMale ? "#fff" : "#f9fafb",
            stroke: isFemale ? "#ec4899" : isMale ? "#8b4513" : "#9ca3af",
            lineWidth: 1.2,
            labelText: (d.data?.fullName as string) ?? "",
            labelPlacement: "center",
            labelFontSize: 14,
            labelFontWeight: 700,
            labelFill: isFemale ? "#be185d" : isMale ? "#1f1f1f" : "#6b7280",
            labelOffsetY: 0,
            labelLineHeight: 18,
            // Ports: define anchor points so edges connect to the node outline
            // instead of the center. G6 v5 auto-selects the nearest port.
            ports: [
              { key: "top", placement: [0.5, 0] },
              { key: "bottom", placement: [0.5, 1] },
              { key: "left", placement: [0, 0.5] },
              { key: "right", placement: [1, 0.5] },
            ],
            badges: badgesList.length > 0 ? badgesList : undefined,
          };
        },
      },
      edge: {
        type: "polyline",
        style: {
          stroke: (d: EdgeData) => {
            if (d.data?.hidden) return "transparent";
            return d.data?.relationType === "SPOUSE_OF" ? "#f59e0b" : "#8b4513";
          },
          lineWidth: (d: EdgeData) => (d.data?.hidden ? 0 : 1.2),
          lineDash: (d: EdgeData) =>
            d.data?.relationType === "SPOUSE_OF" ? [5, 5] : undefined,
        },
      },
      layout: {
        type: "compact-box",
        direction: "TB",
        getWidth: (d: { data?: { nodeType?: string } }) =>
          d?.data?.nodeType === "virtual-root" ? 1 : 38,
        getHeight: (d: { data?: { nodeType?: string } }) =>
          d?.data?.nodeType === "virtual-root" ? 1 : 100,
        getVGap: (d: { data?: { nodeType?: string } }) =>
          d?.data?.nodeType === "virtual-root" ? 0 : 6,
        getHGap: () => 10,
      },
      behaviors: [
        "drag-canvas",
        { type: "zoom-canvas", trigger: [] },
        { type: "zoom-canvas", trigger: ["pinch"] },
        {
          type: "collapse-expand",
          trigger: "dblclick",
        },
      ],
      plugins: [
        {
          type: "tooltip",
          getContent: (_event: unknown, items: Array<{ id?: string; data?: Record<string, unknown> }>) => {
            const item = items?.[0];
            if (!item?.data) return "";
            const name = ((item.data.fullName as string) ?? "").replace(/\n/g, "");
            const gen = item.data.generation as number | null;
            const birthOrder = item.data.birthOrder as number | null;
            const spouses = item.data.spouseNames as string[] | undefined;
            const alive = item.data.aliveStatus as string ?? "";
            const birth = item.data.birth as string ?? "";
            const death = item.data.death as string ?? "";
            const lines: string[] = [];
            if (gen != null) lines.push(`${gen}代`);
            if (birthOrder != null) lines.push(`排行第${birthOrder}`);
            if (alive) lines.push(alive);
            if (birth) lines.push(`生:${birth}`);
            if (death) lines.push(`卒:${death}`);
            if (spouses?.length) lines.push(`配偶:${spouses.join("、")}`);
            return lines.length > 0
              ? `<div style="padding:8px 12px;font-size:12px;line-height:1.6"><strong>${name}</strong><br/>${lines.join("<br/>")}</div>`
              : name;
          },
        },
      ],
    } as GraphOptions);

    // Node click → select
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    graph.on("node:click", (event: any) => {
      const nodeId = event?.target?.id as string | undefined;
      if (nodeId) {
        setSelectedNodeId(nodeId);
        setShowNodeDetail(true);
      }
    });

    graph.render().then(() => {
      // Fit view only on first load; subsequent hot-updates preserve viewport
      graphRef.current?.fitView();
    }).catch(() => {
      setError("家谱树渲染失败。");
    });

    graphRef.current = graph;
    // No cleanup returned here — graph is preserved for hot updates.
    // Destruction is handled by the unmount-only effect below.
  }, [treeData]);

  // ---- G6 Graph: destroy only on component unmount ----
  useEffect(() => {
    return () => {
      if (graphRef.current) {
        try {
          graphRef.current.destroy();
        } catch {
          // Graph DOM nodes may have been removed by React reconciliation
        }
        graphRef.current = null;
      }
    };
  }, []);

  // Resize handler
  useEffect(() => {
    if (!graphRef.current || !treeContainerRef.current) return;

    const observer = new ResizeObserver(() => {
      if (graphRef.current && treeContainerRef.current) {
        graphRef.current.resize(
          treeContainerRef.current.clientWidth,
          treeContainerRef.current.clientHeight,
        );
      }
    });

    observer.observe(treeContainerRef.current);
    return () => observer.disconnect();
  }, []);

  async function refreshSubtree() {
    setReloadToken((prev) => prev + 1);

    const response = await fetch("/api/tree/root", { method: "GET" });
    const payload = (await response.json().catch(() => null)) as RootResponse | null;

    if (response.ok && payload?.root) {
      setAutoRootId(payload.root.id);
      setSelectedRootId((prev) => (prev && prev !== payload.root!.id ? prev : payload.root!.id));
    }
  }

  async function toggleFullscreen() {
    // Use CSS-based fullscreen (works on all platforms including iOS Safari)
    if (isFullscreen) {
      setIsFullscreen(false);
      // Also exit browser fullscreen if active
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      return;
    }
    setIsFullscreen(true);
    // Also try browser fullscreen API for desktop (hides browser chrome)
    const container = treeSectionRef.current;
    if (container) {
      await container.requestFullscreen().catch(() => {
        // Fullscreen API not supported or denied; CSS fullscreen is sufficient
      });
    }
  }

  const exportTreeAsImage = useCallback(async () => {
    if (!graphRef.current) {
      setPanelMessage("无可导出的家谱树内容。");
      return;
    }

    setPanelMessage("正在导出图片...");

    try {
      const dataUrl = await graphRef.current.toDataURL({
        mode: "overall",
        type: "image/png",
      });

      const link = document.createElement("a");
      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
      link.download = `家谱树-${dateStr}.png`;
      link.href = dataUrl;
      link.click();

      setPanelMessage("家谱树图片已导出。");
    } catch {
      setPanelMessage("导出图片失败，请重试。");
    }
  }, []);

  const selectedNode = useMemo(() => {
    if (!treeData || !selectedNodeId) return null;
    return treeData.nodes.find((item) => item.id === selectedNodeId) ?? null;
  }, [treeData, selectedNodeId]);

  function openEditDialog() {
    if (!selectedNode) return;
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
      birthOrder: selectedNode.birthOrder == null ? "" : String(selectedNode.birthOrder),
    });
    clearSelectedImages();
    setEditOpen(true);
  }

  function openAddChildDialog() {
    if (!selectedNode) return;
    const defaultRelation = selectedNode.gender === "FEMALE" ? "MOTHER_OF" : "FATHER_OF";
    setChildForm({
      fullName: "",
      gender: "UNKNOWN",
      birthYearMonth: "",
      birthOrder: "",
      relationType: defaultRelation,
    });
    setAddChildOpen(true);
  }

  function openAddSpouseDialog() {
    if (!selectedNode) return;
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
    if (!selectedNode || !editForm) return;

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
      const uploadResult = await uploadAndBindMemberImages(selectedNode.id);
      if (uploadResult.uploadedCount > 0) {
        nextMessage += `，已上传 ${uploadResult.uploadedCount} 张图片`;
      }
      if (uploadResult.failedNames.length > 0) {
        nextMessage += `，${uploadResult.failedNames.length} 张上传失败：${uploadResult.failedNames.join("、")}`;
      }
    }

    setEditOpen(false);
    clearSelectedImages();
    setSavingEdit(false);
    setPanelMessage(nextMessage);
    await refreshSubtree();
  }

  async function handleUnbindImageFromSelectedNode(image: { id: string; fileName: string }) {
    if (!selectedNode) return;

    const confirmed = window.confirm(`确认解绑图片 ${image.fileName} 吗？\n原图片文件会保留。`);
    if (!confirmed) return;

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
    if (!selectedNode) return;

    setSavingChild(true);
    setPanelMessage(null);

    const result = await createRelatedMember({
      fromMemberId: selectedNode.id,
      relationType: childForm.relationType,
      memberPayload: {
        fullName: childForm.fullName,
        gender: childForm.gender,
        birthYearMonth: childForm.birthYearMonth,
        birthOrder: childForm.birthOrder,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
        paternalGeneration:
          childForm.relationType === "FATHER_OF" && selectedNode.paternalGeneration != null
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
    if (!selectedNode) return;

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
      {/* ---- Toolbar ---- */}
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">家谱树</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm text-[color:var(--muted)]" htmlFor="tree-root-select">
            根节点
          </label>
          <div ref={rootDropdownRef} className="relative z-10 overflow-visible">
            <input
              id="tree-root-select"
              type="text"
              placeholder="搜索成员..."
              value={
                rootDropdownOpen
                  ? rootSearchQuery
                  : (allMembers.find((m) => m.id === selectedRootId)?.fullName ?? "")
              }
              onChange={(e) => {
                setRootSearchQuery(e.target.value);
                setRootDropdownOpen(true);
              }}
              onFocus={() => {
                setRootSearchQuery("");
                setRootDropdownOpen(true);
              }}
              className="rounded-xl border border-[color:var(--border)] bg-white pl-2 py-2 text-sm w-[100px] outline-none focus:border-[color:var(--accent)] transition-colors"
            />
            {rootDropdownOpen && (
              <div className="absolute left-0 top-full mt-1 z-30 max-h-[240px] w-[260px] overflow-y-auto rounded-xl border border-[color:var(--border)] bg-white shadow-lg">
                {filteredRootMembers.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-[color:var(--muted)]">无匹配成员</div>
                ) : (
                  filteredRootMembers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        if (member.id !== selectedRootId) {
                          setSelectedRootId(member.id);
                        }
                        setRootDropdownOpen(false);
                        setRootSearchQuery("");
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-sm text-left transition-colors hover:bg-orange-50 ${
                        member.id === selectedRootId ? "bg-orange-50 text-[color:var(--accent)] font-medium" : ""
                      }`}
                    >
                      <span>{member.fullName}</span>
                      <span className="flex items-center gap-1">
                        {member.paternalGeneration != null && (
                          <span className="text-xs text-[color:var(--muted)]">{member.paternalGeneration}代</span>
                        )}
                        {member.id === autoRootId && (
                          <span className="text-xs text-[color:var(--accent)] font-medium">推荐</span>
                        )}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <label className="text-sm text-[color:var(--muted)]" htmlFor="tree-depth">
            深度
          </label>
          <select
            id="tree-depth"
            value={depth}
            onChange={(event) => setDepth(event.target.value)}
            className="rounded-xl border border-[color:var(--border)] bg-white py-2 text-sm"
          >
            <option value="all">全部</option>
            {Array.from({ length: 16 }, (_, index) => 5 + index).map((value) => (
              <option key={value} value={String(value)}>
                {value} 层
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ---- Messages ---- */}
      {error ? (
        <p className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}

      {panelMessage ? (
        <p className="mt-4 rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3 text-sm text-[color:var(--muted)]">
          {panelMessage}
        </p>
      ) : null}

      {/* ---- Tree Canvas ---- */}
      <div className="mt-6 grid gap-4 lg:gap-6">
        <div
          className={`relative overflow-hidden bg-white ${
            isFullscreen
              ? "tree-fullscreen"
              : "h-[430px] sm:h-[560px] lg:h-[680px] rounded-[24px] border border-[color:var(--border)]"
          }`}
        >
          <div className="absolute right-3 top-3 z-20 flex gap-2">
            <button
              type="button"
              onClick={() => {
                void exportTreeAsImage();
              }}
              disabled={loading || !treeData}
              className="rounded-xl border border-[color:var(--border)] bg-white/95 px-3 py-2 text-xs font-medium text-[color:var(--foreground)] shadow-sm transition hover:border-[color:var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              导出图片
            </button>
            <button
              type="button"
              onClick={() => {
                void toggleFullscreen();
              }}
              className="rounded-xl border border-[color:var(--border)] bg-white/95 px-3 py-2 text-xs font-medium text-[color:var(--foreground)] shadow-sm transition hover:border-[color:var(--accent)]"
            >
              {isFullscreen ? "退出全屏" : "全屏查看"}
            </button>
          </div>
          {/* Always render tree container to keep G6 canvas alive; overlay loading indicator */}
          <div ref={treeContainerRef} className="h-full w-full" style={{ touchAction: "none", overscrollBehavior: "none", userSelect: "none", WebkitUserSelect: "none" }} />
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 text-sm text-[color:var(--muted)]">家谱树加载中...</div>
          )}
        </div>
      </div>

      {/* ---- Modals ---- */}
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
          birthOrder: "",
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
