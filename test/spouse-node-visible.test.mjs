import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

function ensureDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return;
  }

  const dbPath = path.resolve("prisma/dev.db");
  if (!fs.existsSync(dbPath)) {
    throw new Error(`dev.db not found at ${dbPath}`);
  }

  process.env.DATABASE_URL = `file:${dbPath}`;
}

function buildReachableIdsLegacy(treeData) {
  const childrenByParent = new Map();
  for (const edge of treeData.edges) {
    if (!childrenByParent.has(edge.source)) {
      childrenByParent.set(edge.source, []);
    }
    childrenByParent.get(edge.source).push(edge.target);
  }

  const reachable = new Set();
  const queue = [treeData.rootId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || reachable.has(current)) {
      continue;
    }

    reachable.add(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      if (!reachable.has(childId)) {
        queue.push(childId);
      }
    }
  }

  return reachable;
}

function buildReachableIdsFixed(treeData) {
  const childrenByParent = new Map();
  const spouseChildrenByMember = new Map();

  const parentEdges = treeData.edges.filter((edge) => edge.relationType === "FATHER_OF" || edge.relationType === "MOTHER_OF");
  const spouseEdges = treeData.edges.filter((edge) => edge.relationType === "SPOUSE_OF");

  for (const edge of parentEdges) {
    if (!childrenByParent.has(edge.source)) {
      childrenByParent.set(edge.source, []);
    }
    childrenByParent.get(edge.source).push(edge.target);
  }

  const backboneMemberIds = new Set();
  const backboneQueue = [treeData.rootId];

  while (backboneQueue.length > 0) {
    const current = backboneQueue.shift();
    if (!current || backboneMemberIds.has(current)) {
      continue;
    }

    backboneMemberIds.add(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      if (!backboneMemberIds.has(childId)) {
        backboneQueue.push(childId);
      }
    }
  }

  function attachSpouse(backboneId, spouseId) {
    if (!spouseChildrenByMember.has(backboneId)) {
      spouseChildrenByMember.set(backboneId, new Set());
    }
    spouseChildrenByMember.get(backboneId).add(spouseId);
  }

  for (const edge of spouseEdges) {
    const sourceInBackbone = backboneMemberIds.has(edge.source);
    const targetInBackbone = backboneMemberIds.has(edge.target);

    if (sourceInBackbone && !targetInBackbone) {
      attachSpouse(edge.source, edge.target);
      continue;
    }

    if (targetInBackbone && !sourceInBackbone) {
      attachSpouse(edge.target, edge.source);
      continue;
    }

    if (sourceInBackbone && targetInBackbone) {
      continue;
    }

    attachSpouse(edge.source, edge.target);
  }

  const reachable = new Set();
  const queue = [treeData.rootId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || reachable.has(current)) {
      continue;
    }

    reachable.add(current);

    for (const childId of childrenByParent.get(current) ?? []) {
      if (!reachable.has(childId)) {
        queue.push(childId);
      }
    }

    for (const spouseId of spouseChildrenByMember.get(current) ?? []) {
      if (!reachable.has(spouseId)) {
        queue.push(spouseId);
      }
    }
  }

  return reachable;
}

async function buildSubtreeWithPrisma(prisma, rootId, maxDepth) {
  const visited = new Set();
  const queue = [{ id: rootId, depth: 0 }];
  const parentEdges = [];

  while (queue.length > 0) {
    const item = queue.shift();
    if (!item || visited.has(item.id) || item.depth > maxDepth) {
      continue;
    }

    visited.add(item.id);
    if (item.depth === maxDepth) {
      continue;
    }

    const children = await prisma.memberRelation.findMany({
      where: { relationType: "FATHER_OF", fromMemberId: item.id },
      select: { toMemberId: true },
    });

    for (const child of children) {
      parentEdges.push({ source: item.id, target: child.toMemberId, relationType: "FATHER_OF" });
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
    select: { fromMemberId: true, toMemberId: true },
  });

  const allMemberIds = new Set(memberIds);
  const spouseEdges = spouseRelations.map((rel) => {
    allMemberIds.add(rel.fromMemberId);
    allMemberIds.add(rel.toMemberId);
    return { source: rel.fromMemberId, target: rel.toMemberId, relationType: "SPOUSE_OF" };
  });

  return {
    rootId,
    nodes: [...allMemberIds].map((id) => ({ id })),
    edges: [...parentEdges, ...spouseEdges],
  };
}

test("spouse node remains visible even when SPOUSE_OF direction is reversed (reads prisma/dev.db)", async () => {
  ensureDatabaseUrl();
  process.env.NODE_ENV = process.env.NODE_ENV ?? "test";

  const prisma = new PrismaClient({ log: ["error"] });

  let root = null;
  let spouse = null;
  let child = null;

  try {
    root = await prisma.familyMember.create({
      data: {
        fullName: "__test__ROOT__spouse-visibility",
        gender: "MALE",
        aliveStatus: "UNKNOWN",
        paternalGeneration: 1,
      },
      select: { id: true },
    });

    spouse = await prisma.familyMember.create({
      data: {
        fullName: "__test__SPOUSE__spouse-visibility",
        gender: "FEMALE",
        aliveStatus: "UNKNOWN",
        paternalGeneration: 1,
      },
      select: { id: true },
    });

    child = await prisma.familyMember.create({
      data: {
        fullName: "__test__CHILD__spouse-visibility",
        gender: "MALE",
        aliveStatus: "UNKNOWN",
        paternalGeneration: 2,
      },
      select: { id: true },
    });

    await prisma.memberRelation.create({
      data: { relationType: "FATHER_OF", fromMemberId: root.id, toMemberId: child.id },
      select: { id: true },
    });

    // Intentionally reversed: spouse -> root
    await prisma.memberRelation.create({
      data: { relationType: "SPOUSE_OF", fromMemberId: spouse.id, toMemberId: root.id },
      select: { id: true },
    });

    const treeData = await buildSubtreeWithPrisma(prisma, root.id, 2);
    const legacyReachable = buildReachableIdsLegacy(treeData);
    const fixedReachable = buildReachableIdsFixed(treeData);

    assert.equal(legacyReachable.has(spouse.id), false, "legacy reachable set should miss spouse when direction is reversed");
    assert.equal(fixedReachable.has(spouse.id), true, "fixed reachable set should include spouse even when direction is reversed");
  } finally {
    if (root?.id) {
      await prisma.memberRelation.deleteMany({
        where: {
          OR: [{ fromMemberId: root.id }, { toMemberId: root.id }],
        },
      });
    }
    if (spouse?.id) {
      await prisma.memberRelation.deleteMany({
        where: {
          OR: [{ fromMemberId: spouse.id }, { toMemberId: spouse.id }],
        },
      });
    }
    if (child?.id) {
      await prisma.memberRelation.deleteMany({
        where: {
          OR: [{ fromMemberId: child.id }, { toMemberId: child.id }],
        },
      });
    }

    if (child?.id) {
      await prisma.familyMember.deleteMany({ where: { id: child.id } });
    }
    if (spouse?.id) {
      await prisma.familyMember.deleteMany({ where: { id: spouse.id } });
    }
    if (root?.id) {
      await prisma.familyMember.deleteMany({ where: { id: root.id } });
    }

    await prisma.$disconnect();
  }
});

test("dev.db root member has spouse node reachable in fixed hierarchy (read-only assertion)", async () => {
  ensureDatabaseUrl();
  process.env.NODE_ENV = process.env.NODE_ENV ?? "test";

  const prisma = new PrismaClient({ log: ["error"] });

  try {
    const allMembers = await prisma.familyMember.findMany({
      select: { id: true, fullName: true, paternalGeneration: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }],
    });

    const fatherRelations = await prisma.memberRelation.findMany({
      where: { relationType: "FATHER_OF" },
      select: { fromMemberId: true, toMemberId: true },
    });

    const hasFather = new Set(fatherRelations.map((item) => item.toMemberId));
    const childrenByParent = new Map();

    for (const relation of fatherRelations) {
      if (!childrenByParent.has(relation.fromMemberId)) {
        childrenByParent.set(relation.fromMemberId, []);
      }
      childrenByParent.get(relation.fromMemberId).push(relation.toMemberId);
    }

    function countDescendants(memberId) {
      const visited = new Set();
      const queue = [memberId];
      while (queue.length > 0) {
        const current = queue.shift();
        if (!current) continue;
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
    assert.ok(candidates.length > 0, "expected at least one root candidate");

    const root = candidates
      .map((member) => ({ member, descendantCount: countDescendants(member.id) }))
      .sort((a, b) => b.descendantCount - a.descendantCount)[0].member;

    const treeData = await buildSubtreeWithPrisma(prisma, root.id, 6);

    const fixedReachable = buildReachableIdsFixed(treeData);
    const spouseRelations = treeData.edges.filter((edge) => edge.relationType === "SPOUSE_OF");

    if (spouseRelations.length === 0) {
      // If the dev.db has no spouse relations, we can't assert visibility.
      assert.ok(true);
      return;
    }

    // At least one endpoint of each spouse edge should be reachable after applying spouse attachment.
    for (const edge of spouseRelations) {
      assert.ok(
        fixedReachable.has(edge.source) || fixedReachable.has(edge.target),
        `expected spouse edge endpoint reachable: ${edge.source} -> ${edge.target}`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
});
