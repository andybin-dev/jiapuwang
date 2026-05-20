import { NextRequest, NextResponse } from "next/server";

import { canWrite, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { saveUploadFile, validateUploadFile } from "@/lib/storage/materials";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  if (!canWrite(session)) {
    return NextResponse.json({ message: "无写入权限" }, { status: 403 });
  }

  const formData = await request.formData();
  const input = formData.get("file");

  if (!(input instanceof File)) {
    return NextResponse.json({ message: "请先选择上传文件。" }, { status: 400 });
  }

  const validation = validateUploadFile(input);

  if (!validation.ok) {
    return NextResponse.json({ message: validation.message }, { status: 400 });
  }

  const stored = await saveUploadFile(input);

  const item = await prisma.materialAsset.create({
    data: {
      fileName: input.name,
      fileType: input.type,
      fileSize: input.size,
      storagePath: stored.relativePath,
      uploadedById: session.adminId,
    },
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
  });

  await logAdminAction({
    operatorAdminId: session.adminId,
    actionType: "CREATE",
    targetType: "MATERIAL",
    targetId: item.id,
    payloadSnapshot: {
      fileName: item.fileName,
      fileType: item.fileType,
      fileSize: item.fileSize,
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}
