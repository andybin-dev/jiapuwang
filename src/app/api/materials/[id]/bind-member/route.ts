import { NextRequest, NextResponse } from "next/server";

import { canWrite, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { bindMaterialSchema } from "@/lib/validators/material";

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
  const payload = await request.json().catch(() => null);
  const parsed = bindMaterialSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "参数校验失败",
        errors: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const [material, member] = await Promise.all([
    prisma.materialAsset.findUnique({ where: { id: materialId } }),
    prisma.familyMember.findUnique({ where: { id: parsed.data.memberId } }),
  ]);

  if (!material) {
    return NextResponse.json({ message: "资料不存在" }, { status: 404 });
  }

  if (!member) {
    return NextResponse.json({ message: "成员不存在" }, { status: 404 });
  }

  const existing = await prisma.materialBinding.findFirst({
    where: {
      materialId,
      memberId: member.id,
    },
  });

  if (existing) {
    return NextResponse.json({ message: "该资料已绑定到该成员" }, { status: 409 });
  }

  const binding = await prisma.materialBinding.create({
    data: {
      materialId,
      memberId: member.id,
      note: parsed.data.note,
    },
    select: {
      id: true,
      note: true,
      createdAt: true,
      member: {
        select: {
          id: true,
          fullName: true,
        },
      },
    },
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "UPDATE",
    targetType: "MATERIAL",
    targetId: materialId,
    payloadSnapshot: {
      action: "bind_member",
      memberId: member.id,
      memberName: member.fullName,
    },
  });

  return NextResponse.json({ item: binding }, { status: 201 });
}

export async function DELETE(request: NextRequest, context: Context) {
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
