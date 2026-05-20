import { NextRequest, NextResponse } from "next/server";

import { canWrite, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { relationDetailSelect, validateRelationCreation } from "@/lib/relations";
import { createRelationSchema } from "@/lib/validators/relation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const keyword = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  const items = await prisma.memberRelation.findMany({
    where: keyword
      ? {
          OR: [
            { fromMember: { fullName: { contains: keyword } } },
            { toMember: { fullName: { contains: keyword } } },
          ],
        }
      : undefined,
    orderBy: [{ createdAt: "desc" }],
    select: relationDetailSelect,
  });

  return NextResponse.json({ items, keyword });
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canWrite(session)) {
    return NextResponse.json({ message: "无写入权限" }, { status: 403 });
  }

  const payload = await request.json().catch(() => null);
  const parsed = createRelationSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "参数校验失败",
        errors: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const validation = await validateRelationCreation(parsed.data);

  if (!validation.ok) {
    return NextResponse.json({ message: validation.message }, { status: validation.status });
  }

  const relation = await prisma.memberRelation.create({
    data: parsed.data,
    select: relationDetailSelect,
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "CREATE",
    targetType: "RELATION",
    targetId: relation.id,
    payloadSnapshot: {
      relationType: relation.relationType,
      fromMemberName: relation.fromMember.fullName,
      toMemberName: relation.toMember.fullName,
    },
  });

  return NextResponse.json({ item: relation }, { status: 201 });
}
