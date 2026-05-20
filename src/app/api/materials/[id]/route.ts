import { NextRequest, NextResponse } from "next/server";

import { canDelete, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { removeStoredFile } from "@/lib/storage/materials";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canDelete(session)) {
    return NextResponse.json({ message: "无删除权限" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.materialAsset.findUnique({ where: { id } });

  if (!existing) {
    return NextResponse.json({ message: "资料不存在" }, { status: 404 });
  }

  await prisma.materialAsset.delete({ where: { id } });
  await removeStoredFile(existing.storagePath);

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "DELETE",
    targetType: "MATERIAL",
    targetId: id,
    payloadSnapshot: {
      fileName: existing.fileName,
    },
  });

  return NextResponse.json({ success: true });
}
