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
  const keyword = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const skip = (page - 1) * pageSize;

  const where = keyword
    ? {
        OR: [
          { fileName: { contains: keyword } },
          {
            bindings: {
              some: {
                member: {
                  fullName: { contains: keyword },
                },
              },
            },
          },
        ],
      }
    : undefined;

  const [items, total] = await Promise.all([
    prisma.materialAsset.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        fileName: true,
        fileType: true,
        fileSize: true,
        storagePath: true,
        createdAt: true,
        uploadedBy: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        bindings: {
          orderBy: [{ createdAt: "desc" }],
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
        },
      },
    }),
    prisma.materialAsset.count({ where }),
  ]);

  return NextResponse.json({
    page,
    pageSize,
    keyword,
    total,
    items,
  });
}
