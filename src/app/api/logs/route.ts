import { ActionType, TargetType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const actionTypeSet = new Set<ActionType>(["CREATE", "UPDATE", "DELETE", "LOGIN"]);
const targetTypeSet = new Set<TargetType>(["MEMBER", "RELATION", "MATERIAL", "AUTH"]);

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const page = Math.max(Number(request.nextUrl.searchParams.get("page") ?? "1"), 1);
  const pageSize = Math.min(Math.max(Number(request.nextUrl.searchParams.get("pageSize") ?? "20"), 1), 100);
  const keyword = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  const actionTypeRaw = request.nextUrl.searchParams.get("actionType")?.trim() ?? "";
  const targetTypeRaw = request.nextUrl.searchParams.get("targetType")?.trim() ?? "";

  const actionType = actionTypeSet.has(actionTypeRaw as ActionType)
    ? (actionTypeRaw as ActionType)
    : undefined;
  const targetType = targetTypeSet.has(targetTypeRaw as TargetType)
    ? (targetTypeRaw as TargetType)
    : undefined;

  const skip = (page - 1) * pageSize;

  const where = {
    ...(actionType ? { actionType } : {}),
    ...(targetType ? { targetType } : {}),
    ...(keyword
      ? {
          OR: [
            {
              operator: {
                username: { contains: keyword },
              },
            },
            {
              operator: {
                displayName: { contains: keyword },
              },
            },
            {
              targetId: { contains: keyword },
            },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.operationLog.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        actionType: true,
        targetType: true,
        targetId: true,
        payloadSnapshot: true,
        createdAt: true,
        operator: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
      },
    }),
    prisma.operationLog.count({ where }),
  ]);

  return NextResponse.json({
    page,
    pageSize,
    keyword,
    actionType: actionType ?? null,
    targetType: targetType ?? null,
    total,
    items,
  });
}
