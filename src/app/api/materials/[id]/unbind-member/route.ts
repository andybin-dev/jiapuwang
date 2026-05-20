import { NextRequest, NextResponse } from "next/server";

import { canWrite, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canWrite(session)) {
    return NextResponse.json({ message: "无写入权限" }, { status: 403 });
  }

  const { id: materialId } = await context.params;
  const payload = (await request.json().catch(() => null)) as { memberId?: string } | null;
  const memberId = payload?.memberId?.trim();

  if (!memberId) {
    return NextResponse.json({ message: "memberId 必填" }, { status: 400 });
  }

  const existing = await prisma.materialBinding.findFirst({
    where: {
      materialId,
      memberId,
    },
    select: {
      id: true,
      member: {
        select: {
          id: true,
          fullName: true,
        },
      },
    },
  });

  if (!existing) {
    return NextResponse.json({ message: "该资料未绑定到该成员" }, { status: 404 });
  }

  await prisma.materialBinding.delete({ where: { id: existing.id } });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "UPDATE",
    targetType: "MATERIAL",
    targetId: materialId,
    payloadSnapshot: {
      action: "unbind_member",
      memberId: existing.member.id,
      memberName: existing.member.fullName,
    },
  });

  return NextResponse.json({ success: true });
}
