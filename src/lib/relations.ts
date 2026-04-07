import { Prisma, RelationType } from "@prisma/client";

import { prisma } from "@/lib/prisma";

const parentRelationTypes: RelationType[] = ["FATHER_OF", "MOTHER_OF"];

export async function wouldCreateAncestryCycle(parentId: string, childId: string) {
  const visited = new Set<string>();
  const queue = [childId];

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (!currentId || visited.has(currentId)) {
      continue;
    }

    if (currentId === parentId) {
      return true;
    }

    visited.add(currentId);

    const relations = await prisma.memberRelation.findMany({
      where: {
        fromMemberId: currentId,
        relationType: {
          in: parentRelationTypes,
        },
      },
      select: {
        toMemberId: true,
      },
    });

    for (const relation of relations) {
      if (!visited.has(relation.toMemberId)) {
        queue.push(relation.toMemberId);
      }
    }
  }

  return false;
}

export async function validateRelationCreation(input: {
  fromMemberId: string;
  toMemberId: string;
  relationType: RelationType;
}) {
  const [fromMember, toMember] = await Promise.all([
    prisma.familyMember.findUnique({ where: { id: input.fromMemberId } }),
    prisma.familyMember.findUnique({ where: { id: input.toMemberId } }),
  ]);

  if (!fromMember || !toMember) {
    return { ok: false as const, status: 404, message: "成员不存在" };
  }

  if (input.relationType === "FATHER_OF") {
    if (fromMember.gender === "FEMALE") {
      return { ok: false as const, status: 400, message: "女性成员不能建立父子关系" };
    }

    const existingFather = await prisma.memberRelation.findFirst({
      where: {
        toMemberId: input.toMemberId,
        relationType: "FATHER_OF",
      },
    });

    if (existingFather) {
      return { ok: false as const, status: 409, message: "该成员已经存在父亲关系" };
    }

    if (await wouldCreateAncestryCycle(input.fromMemberId, input.toMemberId)) {
      return { ok: false as const, status: 409, message: "该关系会形成祖先闭环，已阻止创建" };
    }
  }

  if (input.relationType === "MOTHER_OF") {
    if (fromMember.gender === "MALE") {
      return { ok: false as const, status: 400, message: "男性成员不能建立母子关系" };
    }

    const existingMother = await prisma.memberRelation.findFirst({
      where: {
        toMemberId: input.toMemberId,
        relationType: "MOTHER_OF",
      },
    });

    if (existingMother) {
      return { ok: false as const, status: 409, message: "该成员已经存在母亲关系" };
    }

    if (await wouldCreateAncestryCycle(input.fromMemberId, input.toMemberId)) {
      return { ok: false as const, status: 409, message: "该关系会形成祖先闭环，已阻止创建" };
    }
  }

  if (input.relationType === "SPOUSE_OF") {
    const existingSpouse = await prisma.memberRelation.findFirst({
      where: {
        relationType: "SPOUSE_OF",
        OR: [
          {
            fromMemberId: input.fromMemberId,
            toMemberId: input.toMemberId,
          },
          {
            fromMemberId: input.toMemberId,
            toMemberId: input.fromMemberId,
          },
        ],
      },
    });

    if (existingSpouse) {
      return { ok: false as const, status: 409, message: "配偶关系已存在，无需重复创建" };
    }
  }

  return {
    ok: true as const,
    fromMember,
    toMember,
  };
}

export const relationDetailSelect = {
  id: true,
  relationType: true,
  createdAt: true,
  fromMember: {
    select: {
      id: true,
      fullName: true,
      gender: true,
      paternalGeneration: true,
    },
  },
  toMember: {
    select: {
      id: true,
      fullName: true,
      gender: true,
      paternalGeneration: true,
    },
  },
} satisfies Prisma.MemberRelationSelect;
