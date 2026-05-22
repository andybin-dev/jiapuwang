import { RelationType } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type TreeNodeSummary = {
  fatherName: string | null;
  motherName: string | null;
  spouseNames: string[];
  childrenCount: number;
};

export type TreeApiNode = {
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
  images: Array<{
    id: string;
    fileName: string;
    fileSize: number;
    createdAt: Date;
  }>;
  summary: TreeNodeSummary;
};

export type TreeApiEdge = {
  id: string;
  source: string;
  target: string;
  relationType: RelationType;
};

type BuildSubtreeResult = {
  rootId: string;
  nodes: TreeApiNode[];
  edges: TreeApiEdge[];
};

export async function findTreeRoot() {
  const allMembers = await prisma.familyMember.findMany({
    select: {
      id: true,
      fullName: true,
      paternalGeneration: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "asc" }],
  });

  if (allMembers.length === 0) {
    return null;
  }

  const fatherRelations = await prisma.memberRelation.findMany({
    where: { relationType: "FATHER_OF" },
    select: { fromMemberId: true, toMemberId: true },
  });

  const hasFather = new Set(fatherRelations.map((item) => item.toMemberId));
  const childrenByParent = new Map<string, string[]>();

  for (const relation of fatherRelations) {
    if (!childrenByParent.has(relation.fromMemberId)) {
      childrenByParent.set(relation.fromMemberId, []);
    }
    childrenByParent.get(relation.fromMemberId)?.push(relation.toMemberId);
  }

  function countDescendants(memberId: string) {
    const visited = new Set<string>();
    const queue = [memberId];

    while (queue.length > 0) {
      const current = queue.shift();

      if (!current) {
        continue;
      }

      const children = childrenByParent.get(current) ?? [];
      for (const childId of children) {
        if (!visited.has(childId)) {
          visited.add(childId);
          queue.push(childId);
        }
      }
    }

    return visited.size;
  }

  const candidates = [...allMembers].filter((member) => !hasFather.has(member.id));
  const sortedCandidates = candidates
    .map((member) => ({
      member,
      descendantCount: countDescendants(member.id),
    }))
    .sort((a, b) => {
      if (a.descendantCount !== b.descendantCount) {
        return b.descendantCount - a.descendantCount;
      }

      const aHasGeneration = a.member.paternalGeneration != null;
      const bHasGeneration = b.member.paternalGeneration != null;

      if (aHasGeneration !== bHasGeneration) {
        return aHasGeneration ? -1 : 1;
      }

      if (a.member.paternalGeneration !== b.member.paternalGeneration) {
        return (a.member.paternalGeneration ?? 0) - (b.member.paternalGeneration ?? 0);
      }

      return a.member.createdAt.getTime() - b.member.createdAt.getTime();
    });

  return sortedCandidates[0]?.member ?? allMembers[0];
}

export async function buildPaternalSubtree(rootId: string, maxDepth: number | null = null): Promise<BuildSubtreeResult | null> {
  const rootMember = await prisma.familyMember.findUnique({
    where: { id: rootId },
    select: { id: true },
  });

  if (!rootMember) {
    return null;
  }

  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }];
  const descendantEdges: Array<{ source: string; target: string }> = [];

  while (queue.length > 0) {
    const item = queue.shift();

    if (!item || visited.has(item.id) || (maxDepth !== null && item.depth > maxDepth)) {
      continue;
    }

    visited.add(item.id);

    if (maxDepth !== null && item.depth === maxDepth) {
      continue;
    }

    const children = await prisma.memberRelation.findMany({
      where: {
        relationType: "FATHER_OF",
        fromMemberId: item.id,
      },
      select: {
        toMemberId: true,
      },
    });

    for (const child of children) {
      descendantEdges.push({ source: item.id, target: child.toMemberId });

      if (!visited.has(child.toMemberId)) {
        queue.push({ id: child.toMemberId, depth: item.depth + 1 });
      }
    }
  }

  const memberIds = [...visited];

  const spouseRelations = await prisma.memberRelation.findMany({
    where: {
      relationType: "SPOUSE_OF",
      OR: [{ fromMemberId: { in: memberIds } }, { toMemberId: { in: memberIds } }],
    },
    select: {
      fromMemberId: true,
      toMemberId: true,
      fromMember: {
        select: {
          id: true,
          fullName: true,
        },
      },
      toMember: {
        select: {
          id: true,
          fullName: true,
        },
      },
    },
  });

  const memberIdSet = new Set(memberIds);
  const spouseIds = new Set<string>();
  const spouseEdges: Array<{ source: string; target: string }> = [];

  for (const relation of spouseRelations) {
    const fromVisited = memberIdSet.has(relation.fromMemberId);
    const toVisited = memberIdSet.has(relation.toMemberId);

    if (!fromVisited && !toVisited) {
      continue;
    }

    spouseIds.add(relation.fromMemberId);
    spouseIds.add(relation.toMemberId);
    spouseEdges.push({ source: relation.fromMemberId, target: relation.toMemberId });
  }

  const allMemberIds = [...new Set([...memberIds, ...spouseIds])];

  const [members, incomingRelations] = await Promise.all([
    prisma.familyMember.findMany({
      where: { id: { in: allMemberIds } },
      select: {
        id: true,
        fullName: true,
        gender: true,
        paternalGeneration: true,
        birthOrder: true,
        birthYearMonth: true,
        birthCalendar: true,
        deathYearMonth: true,
        deathCalendar: true,
        address: true,
        remark: true,
        aliveStatus: true,
        materialBindings: {
          orderBy: {
            createdAt: "desc",
          },
          select: {
            material: {
              select: {
                id: true,
                fileName: true,
                fileType: true,
                fileSize: true,
                createdAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.memberRelation.findMany({
      where: {
        relationType: { in: ["FATHER_OF", "MOTHER_OF"] },
        toMemberId: { in: allMemberIds },
      },
      select: {
        relationType: true,
        toMemberId: true,
        fromMember: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    }),
  ]);

  const fatherByChild = new Map<string, string>();
  const motherByChild = new Map<string, string>();

  for (const relation of incomingRelations) {
    if (relation.relationType === "FATHER_OF") {
      fatherByChild.set(relation.toMemberId, relation.fromMember.fullName);
    }

    if (relation.relationType === "MOTHER_OF") {
      motherByChild.set(relation.toMemberId, relation.fromMember.fullName);
    }
  }

  const spouseNamesByMember = new Map<string, Set<string>>();

  for (const relation of spouseRelations) {
    if (!spouseNamesByMember.has(relation.fromMemberId)) {
      spouseNamesByMember.set(relation.fromMemberId, new Set());
    }

    if (!spouseNamesByMember.has(relation.toMemberId)) {
      spouseNamesByMember.set(relation.toMemberId, new Set());
    }

    spouseNamesByMember.get(relation.fromMemberId)?.add(relation.toMember.fullName);
    spouseNamesByMember.get(relation.toMemberId)?.add(relation.fromMember.fullName);
  }

  const childrenCountByMember = new Map<string, number>();

  for (const edge of descendantEdges) {
    childrenCountByMember.set(edge.source, (childrenCountByMember.get(edge.source) ?? 0) + 1);
  }

  const nodes: TreeApiNode[] = members.map((member) => ({
    id: member.id,
    fullName: member.fullName,
    gender: member.gender,
    paternalGeneration: member.paternalGeneration,
    birthOrder: member.birthOrder,
    birthYearMonth: member.birthYearMonth,
    birthCalendar: member.birthCalendar,
    deathYearMonth: member.deathYearMonth,
    deathCalendar: member.deathCalendar,
    address: member.address,
    remark: member.remark,
    aliveStatus: member.aliveStatus,
    images: member.materialBindings
      .map((binding) => binding.material)
      .filter((material) => material.fileType.toLowerCase().startsWith("image/"))
      .map((material) => ({
        id: material.id,
        fileName: material.fileName,
        fileSize: material.fileSize,
        createdAt: material.createdAt,
      })),
    summary: {
      fatherName: fatherByChild.get(member.id) ?? null,
      motherName: motherByChild.get(member.id) ?? null,
      spouseNames: [...(spouseNamesByMember.get(member.id) ?? new Set<string>())],
      childrenCount: childrenCountByMember.get(member.id) ?? 0,
    },
  }));

  const fatherEdges: TreeApiEdge[] = descendantEdges.map((edge) => ({
    id: `father-${edge.source}-${edge.target}`,
    source: edge.source,
    target: edge.target,
    relationType: "FATHER_OF",
  }));

  const spouseApiEdges: TreeApiEdge[] = spouseEdges.map((edge) => ({
    id: `spouse-${edge.source}-${edge.target}`,
    source: edge.source,
    target: edge.target,
    relationType: "SPOUSE_OF" as RelationType,
  }));

  const edges: TreeApiEdge[] = [...fatherEdges, ...spouseApiEdges];

  return {
    rootId,
    nodes,
    edges,
  };
}
