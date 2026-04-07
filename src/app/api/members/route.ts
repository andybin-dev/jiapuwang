import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const page = Math.max(Number(request.nextUrl.searchParams.get("page") ?? "1"), 1);
  const pageSize = Math.min(Math.max(Number(request.nextUrl.searchParams.get("pageSize") ?? "20"), 1), 100);
  const skip = (page - 1) * pageSize;

  const [items, total] = await Promise.all([
    prisma.familyMember.findMany({
      skip,
      take: pageSize,
      orderBy: [{ paternalGeneration: "asc" }, { createdAt: "desc" }],
    }),
    prisma.familyMember.count(),
  ]);

  return NextResponse.json({
    page,
    pageSize,
    total,
    items,
  });
}
