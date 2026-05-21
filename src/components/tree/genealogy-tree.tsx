"use client";

import Tree from "react-d3-tree";
import type { CustomNodeElementProps, RawNodeDatum } from "react-d3-tree";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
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

  function buildNode(id: string, kind: MemberNodeKind = "MEMBER", depth = 0): CollapsibleTreeNodeWithKind {
    if (visited.has(id)) {
      return { name: "循环引用", collapsed: false };
    }

    const node = nodesById.get(id);

    if (!node) {
      return { name: "未知成员", collapsed: false };
    }

    visited.add(id);

    const generation = `${depth + 1}代`;
    const birth = node.birthYearMonth ?? "出生未知";
    const death = node.deathYearMonth ?? (node.aliveStatus === "ALIVE" ? "在世" : "逝世未知");
    const spouses = node.summary.spouseNames.length > 0 ? node.summary.spouseNames.join("、") : "无";

    const children = (childrenByParent.get(id) ?? []).map((childId) => buildNode(childId, "MEMBER", depth + 1));

    return {
      name: node.fullName,
      attributes: {
        memberId: node.id,
        nodeKind: kind,
        generation,
        generationNumber: depth + 1,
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
        <foreignObject x={10} y={-52} width={20} height={16}>
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              fontSize: 8,
              fontWeight: 400,
              color: "#374151",
              lineHeight: 1,
              userSelect: "none",
              fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            }}
          >
            {String(nodeDatum.attributes?.generationNumber ?? "")}代
          </div>
        </foreignObject>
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
            transform="translate(-11,42)"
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
          <line x1={-48} y1={0} x2={-32} y2={0} stroke="#8b4513" strokeWidth={1} strokeLinecap="round" />
          <rect x={-32} y={-58} width={64} height={116} rx={12} ry={12} fill="#fff" stroke="#8b4513" strokeWidth={1.2} />
          <foreignObject x={10} y={-52} width={20} height={16}>
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                fontSize: 8,
                fontWeight: 400,
                color: "#374151",
                lineHeight: 1,
                userSelect: "none",
                fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
              }}
            >
              {String(nodeDatum.attributes?.generationNumber ?? "")}代
            </div>
          </foreignObject>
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
  const [depth, setDepth] = useState<string>("all");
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

  const exportTreeAsImage = useCallback(async () => {
    const element = treeCanvasRef.current;
    if (!element) {
      return;
    }

    const svgElement = element.querySelector("svg") as SVGSVGElement | null;
    if (!svgElement) {
      setPanelMessage("无可导出的家谱树内容。");
      return;
    }

    setPanelMessage("正在导出图片...");

    // 1. Deep-clone the SVG so we can rewrite foreignObjects without affecting the display
    const clonedSvg = svgElement.cloneNode(true) as SVGSVGElement;

    // 2. Replace every <foreignObject> with native SVG elements
    //    foreignObject can't render when loaded as an <img> source — this is why html-to-image fails
    const foreignObjects = clonedSvg.querySelectorAll("foreignObject");
    for (const fo of foreignObjects) {
      const div = fo.querySelector("div");
      if (!div) {
        fo.remove();
        continue;
      }
      const text = div.textContent ?? "";
      const x = parseFloat(fo.getAttribute("x") ?? "0");
      const y = parseFloat(fo.getAttribute("y") ?? "0");
      const w = parseFloat(fo.getAttribute("width") ?? "0");
      const h = parseFloat(fo.getAttribute("height") ?? "0");
      const style = div.getAttribute("style") ?? "";
      const isVertical = style.includes("vertical-rl");
      const fontSize = parseFloat(style.match(/font-size:\s*(\d+)/)?.[1] ?? "12");
      const color = style.match(/color:\s*(#[0-9a-fA-F]+)/)?.[1] ?? "#1f1f1f";
      const fontWeight = style.includes("font-weight:\s*700") ? "700" : "400";

      const textEl = document.createElementNS("http://www.w3.org/2000/svg", "text");
      textEl.setAttribute("font-family", "sans-serif");
      textEl.setAttribute("font-size", String(fontSize));
      textEl.setAttribute("fill", color);
      textEl.setAttribute("font-weight", fontWeight);

      if (isVertical && text.length > 0) {
        // Stack characters vertically using <tspan>
        const chars = [...text];
        const startX = x + w / 2;
        const startY = y + fontSize + 4;
        chars.forEach((ch, i) => {
          const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
          tspan.setAttribute("x", String(startX));
          tspan.setAttribute("dy", i === 0 ? String(startY) : String(fontSize + 2));
          tspan.setAttribute("text-anchor", "middle");
          tspan.textContent = ch;
          textEl.appendChild(tspan);
        });
      } else {
        textEl.setAttribute("x", String(x + w / 2));
        textEl.setAttribute("y", String(y + h / 2 + fontSize / 3));
        textEl.setAttribute("text-anchor", "middle");
        textEl.setAttribute("dominant-baseline", "middle");
        textEl.textContent = text;
      }

      fo.parentNode?.replaceChild(textEl, fo);
    }

    // 3. Insert offscreen to compute full content bounds
    clonedSvg.style.position = "fixed";
    clonedSvg.style.left = "-99999px";
    clonedSvg.style.top = "0";
    clonedSvg.style.overflow = "visible";
    clonedSvg.removeAttribute("width");
    clonedSvg.removeAttribute("height");
    document.body.appendChild(clonedSvg);

    try {
      const mainGroup = clonedSvg.querySelector("g");
      let bboxW = 2400;
      let bboxH = 2400;
      let bboxX = -1200;
      let bboxY = -200;

      if (mainGroup) {
        try {
          const bbox = mainGroup.getBBox();
          bboxW = Math.max(bbox.width, 400);
          bboxH = Math.max(bbox.height, 400);
          bboxX = bbox.x;
          bboxY = bbox.y;
        } catch {
          // fallback defaults
        }
      }

      const pad = 80;
      const vw = bboxW + pad * 2;
      const vh = bboxH + pad * 2;
      const vx = bboxX - pad;
      const vy = bboxY - pad;

      clonedSvg.setAttribute("viewBox", `${vx} ${vy} ${vw} ${vh}`);
      clonedSvg.setAttribute("width", String(vw));
      clonedSvg.setAttribute("height", String(vh));
      clonedSvg.style.width = `${vw}px`;
      clonedSvg.style.height = `${vh}px`;

      // 4. Serialize → Blob → Image → Canvas (3× resolution)
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(clonedSvg);
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("SVG image load failed"));
        img.src = url;
      });

      const scale = 3;
      const canvas = document.createElement("canvas");
      canvas.width = vw * scale;
      canvas.height = vh * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas context unavailable");
      }
      ctx.scale(scale, scale);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, vw, vh);
      ctx.drawImage(img, 0, 0, vw, vh);
      URL.revokeObjectURL(url);

      // 5. Download
      canvas.toBlob((blob) => {
        if (!blob) {
          setPanelMessage("导出图片失败，请重试。");
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const now = new Date();
        const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
        link.download = `家谱树-${dateStr}.png`;
        link.href = blobUrl;
        link.click();
        URL.revokeObjectURL(blobUrl);
        setPanelMessage("家谱树图片已导出。");
      }, "image/png");
    } catch {
      setPanelMessage("导出图片失败，请重试。");
    } finally {
      if (clonedSvg.parentNode) {
        clonedSvg.parentNode.removeChild(clonedSvg);
      }
    }
  }, []);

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
          <div ref={rootDropdownRef} className="relative z-50 overflow-visible">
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
              className="rounded-xl border border-[color:var(--border)] bg-white px-3 py-2 text-sm w-[100px] outline-none focus:border-[color:var(--accent)] transition-colors"
            />
            {rootDropdownOpen && (
              <div className="absolute left-0 top-full mt-1 z-[9999] max-h-[240px] w-[260px] overflow-y-auto rounded-xl border border-[color:var(--border)] bg-white shadow-lg">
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
            className="rounded-xl border border-[color:var(--border)] bg-white px-1 py-2 text-sm"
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
          <div className="absolute right-3 top-3 z-20 flex gap-2">
            <button
              type="button"
              onClick={() => {
                void exportTreeAsImage();
              }}
              disabled={loading || !treeHierarchy}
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
