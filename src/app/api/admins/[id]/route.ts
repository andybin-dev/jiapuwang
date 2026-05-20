import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { canManageAdmins, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const updateAdminSchema = z.object({
  displayName: z.string().trim().optional().nullable(),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "EDITOR", "VIEWER"]).optional(),
  newPassword: z.string().min(6, "密码至少6位").optional(),
});

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canManageAdmins(session)) {
    return NextResponse.json({ message: "无权管理管理员账号" }, { status: 403 });
  }

  const { id } = await context.params;
  const payload = await request.json().catch(() => null);
  const parsed = updateAdminSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { message: "参数校验失败", errors: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await prisma.adminUser.findUnique({ where: { id } });

  if (!existing) {
    return NextResponse.json({ message: "管理员不存在" }, { status: 404 });
  }

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ message: "无更新内容" }, { status: 400 });
  }

  const updateData: Record<string, unknown> = {};

  if (parsed.data.displayName !== undefined) {
    updateData.displayName = parsed.data.displayName;
  }

  if (parsed.data.role !== undefined) {
    updateData.role = parsed.data.role;
  }

  if (parsed.data.newPassword) {
    updateData.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  }

  const admin = await prisma.adminUser.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "UPDATE",
    targetType: "AUTH",
    targetId: admin.id,
    payloadSnapshot: {
      username: admin.username,
      event: "admin_updated",
      changedFields: Object.keys(updateData).filter((k) => k !== "passwordHash"),
    },
  });

  return NextResponse.json({ item: admin });
}

export async function DELETE(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canManageAdmins(session)) {
    return NextResponse.json({ message: "无权管理管理员账号" }, { status: 403 });
  }

  const { id } = await context.params;

  if (id === session.adminId) {
    return NextResponse.json({ message: "不能删除自己的账号" }, { status: 400 });
  }

  const existing = await prisma.adminUser.findUnique({ where: { id } });

  if (!existing) {
    return NextResponse.json({ message: "管理员不存在" }, { status: 404 });
  }

  // Prevent deleting the last SUPER_ADMIN
  if (existing.role === "SUPER_ADMIN") {
    const superAdminCount = await prisma.adminUser.count({
      where: { role: "SUPER_ADMIN" },
    });

    if (superAdminCount <= 1) {
      return NextResponse.json(
        { message: "不能删除最后一个超级管理员" },
        { status: 400 },
      );
    }
  }

  await prisma.adminUser.delete({ where: { id } });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "DELETE",
    targetType: "AUTH",
    targetId: id,
    payloadSnapshot: {
      username: existing.username,
      event: "admin_deleted",
    },
  });

  return NextResponse.json({ success: true });
}
