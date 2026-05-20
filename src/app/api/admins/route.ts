import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { canManageAdmins, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createAdminSchema = z.object({
  username: z.string().trim().min(1, "请输入账号"),
  password: z.string().min(6, "密码至少6位"),
  displayName: z.string().trim().optional(),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "EDITOR", "VIEWER"]),
});

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canManageAdmins(session)) {
    return NextResponse.json({ message: "无权管理管理员账号" }, { status: 403 });
  }

  const items = await prisma.adminUser.findMany({
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: [{ createdAt: "asc" }],
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canManageAdmins(session)) {
    return NextResponse.json({ message: "无权管理管理员账号" }, { status: 403 });
  }

  const payload = await request.json().catch(() => null);
  const parsed = createAdminSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { message: "参数校验失败", errors: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await prisma.adminUser.findUnique({
    where: { username: parsed.data.username },
  });

  if (existing) {
    return NextResponse.json({ message: "账号已存在" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  const admin = await prisma.adminUser.create({
    data: {
      username: parsed.data.username,
      passwordHash,
      displayName: parsed.data.displayName ?? null,
      role: parsed.data.role,
    },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      createdAt: true,
    },
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "CREATE",
    targetType: "AUTH",
    targetId: admin.id,
    payloadSnapshot: {
      username: admin.username,
      role: admin.role,
      event: "admin_created",
    },
  });

  return NextResponse.json({ item: admin }, { status: 201 });
}
