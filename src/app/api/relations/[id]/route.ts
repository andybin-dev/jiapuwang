import { NextRequest, NextResponse } from "next/server";

import { canDelete, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { relationDetailSelect } from "@/lib/relations";

export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canDelete(session)) {
    return NextResponse.json({ message: "无删除权限" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.memberRelation.findUnique({
    where: { id },
    select: relationDetailSelect,
  });

  if (!existing) {
    return NextResponse.json({ message: "关系不存在" }, { status: 404 });
  }

  await prisma.memberRelation.delete({ where: { id } });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "DELETE",
    targetType: "RELATION",
    targetId: id,
    payloadSnapshot: {
      relationType: existing.relationType,
      fromMemberName: existing.fromMember.fullName,
      toMemberName: existing.toMember.fullName,
    },
  });

  return NextResponse.json({ success: true });
}
