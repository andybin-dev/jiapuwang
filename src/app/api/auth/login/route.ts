import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { setSessionCookie } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  username: z.string().trim().min(1, "请输入账号"),
  password: z.string().min(1, "请输入密码"),
});

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ message: "请求参数无效。" }, { status: 400 });
  }

  const admin = await prisma.adminUser.findUnique({
    where: { username: parsed.data.username },
  });

  if (!admin) {
    return NextResponse.json({ message: "用户名或密码错误。" }, { status: 401 });
  }

  const isValid = await bcrypt.compare(parsed.data.password, admin.passwordHash);

  if (!isValid) {
    return NextResponse.json({ message: "用户名或密码错误。" }, { status: 401 });
  }

  const response = NextResponse.json({
    admin: {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      role: admin.role,
    },
  });

  await setSessionCookie(response, {
    adminId: admin.id,
    username: admin.username,
    role: "ADMIN",
  });

  await logAdminAction({
    operatorAdminId: admin.id,
    actionType: "LOGIN",
    targetType: "AUTH",
    payloadSnapshot: {
      username: admin.username,
      event: "login_success",
    },
  });

  return response;
}
