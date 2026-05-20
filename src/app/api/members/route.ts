import { NextRequest, NextResponse } from "next/server";

import { canWrite, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { createMemberSchema } from "@/lib/validators/member";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const page = Math.max(Number(request.nextUrl.searchParams.get("page") ?? "1"), 1);
  const pageSize = Math.min(Math.max(Number(request.nextUrl.searchParams.get("pageSize") ?? "20"), 1), 100);
  const keyword = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const skip = (page - 1) * pageSize;
  const where = keyword
    ? {
        OR: [
          { fullName: { contains: keyword } },
          { address: { contains: keyword } },
          { birthYearMonth: { contains: keyword } },
          { deathYearMonth: { contains: keyword } },
          { remark: { contains: keyword } },
        ],
      }
    : undefined;

  const [items, total] = await Promise.all([
    prisma.familyMember.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: [{ paternalGeneration: "asc" }, { createdAt: "desc" }],
    }),
    prisma.familyMember.count({ where }),
  ]);

  return NextResponse.json({
    page,
    pageSize,
    keyword,
    total,
    items,
  });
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
  const parsed = createMemberSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "参数校验失败",
        errors: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const member = await prisma.familyMember.create({
    data: parsed.data,
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "CREATE",
    targetType: "MEMBER",
    targetId: member.id,
    payloadSnapshot: {
      fullName: member.fullName,
    },
  });

  return NextResponse.json({ item: member }, { status: 201 });
}

