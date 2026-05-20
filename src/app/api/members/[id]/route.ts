import { NextRequest, NextResponse } from "next/server";

import { canDelete, canWrite, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { updateMemberSchema } from "@/lib/validators/member";

export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canWrite(session)) {
    return NextResponse.json({ message: "无写入权限" }, { status: 403 });
  }

  const { id } = await context.params;
  const payload = await request.json().catch(() => null);
  const parsed = updateMemberSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "参数校验失败",
        errors: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const existing = await prisma.familyMember.findUnique({ where: { id } });

  if (!existing) {
    return NextResponse.json({ message: "成员不存在" }, { status: 404 });
  }

  const member = await prisma.familyMember.update({
    where: { id },
    data: parsed.data,
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "UPDATE",
    targetType: "MEMBER",
    targetId: member.id,
    payloadSnapshot: {
      fullName: member.fullName,
    },
  });

  return NextResponse.json({ item: member });
}

export async function DELETE(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canDelete(session)) {
    return NextResponse.json({ message: "无删除权限" }, { status: 403 });
  }

  const { id } = await context.params;
  const forceFlag = request.nextUrl.searchParams.get("force")?.toLowerCase();
  const forceFromHeader = request.headers.get("x-force-delete")?.toLowerCase();
  const forceDelete = forceFlag === "true" || forceFlag === "1" || forceFromHeader === "true" || forceFromHeader === "1";
  const existing = await prisma.familyMember.findUnique({ where: { id } });

  if (!existing) {
    return NextResponse.json({ message: "成员不存在" }, { status: 404 });
  }

  const [relationCount, bindingCount] = await Promise.all([
    prisma.memberRelation.count({
      where: {
        OR: [{ fromMemberId: id }, { toMemberId: id }],
      },
    }),
    prisma.materialBinding.count({
      where: { memberId: id },
    }),
  ]);

  const hasAssociations = relationCount > 0 || bindingCount > 0;

  if (hasAssociations && !forceDelete) {
    return NextResponse.json(
      {
        message: "该成员已有关联关系或资料，无法直接删除。",
        relationCount,
        bindingCount,
        canForceDelete: true,
      },
      { status: 409 }
    );
  }

  try {
    if (hasAssociations && forceDelete) {
      await prisma.$transaction(async (tx) => {
        await tx.memberRelation.deleteMany({
          where: {
            OR: [{ fromMemberId: id }, { toMemberId: id }],
          },
        });

        await tx.materialBinding.deleteMany({
          where: { memberId: id },
        });

        await tx.familyMember.delete({ where: { id } });
      });
    } else {
      await prisma.familyMember.delete({ where: { id } });
    }
  } catch {
    const [remainingRelationCount, remainingBindingCount] = await Promise.all([
      prisma.memberRelation.count({
        where: {
          OR: [{ fromMemberId: id }, { toMemberId: id }],
        },
      }),
      prisma.materialBinding.count({
        where: { memberId: id },
      }),
    ]);

    return NextResponse.json(
      {
        message: "删除失败：成员仍存在关联关系或资料绑定。",
        relationCount: remainingRelationCount,
        bindingCount: remainingBindingCount,
      },
      { status: 409 }
    );
  }

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "DELETE",
    targetType: "MEMBER",
    targetId: id,
    payloadSnapshot: {
      fullName: existing.fullName,
      mode: hasAssociations ? "force" : "normal",
      relationCount,
      bindingCount,
    },
  });

  return NextResponse.json({ success: true });
}
