import { promises as fs } from "fs";

import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveStoredFilePath } from "@/lib/storage/materials";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const { id } = await context.params;

  const item = await prisma.materialAsset.findUnique({ where: { id } });

  if (!item) {
    return NextResponse.json({ message: "资料不存在" }, { status: 404 });
  }

  const absolutePath = resolveStoredFilePath(item.storagePath);
  const fileBuffer = await fs.readFile(absolutePath).catch(() => null);

  if (!fileBuffer) {
    return NextResponse.json({ message: "文件不存在或已损坏" }, { status: 404 });
  }

  const encodedName = encodeURIComponent(item.fileName);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": item.fileType,
      "Content-Length": String(item.fileSize),
      "Content-Disposition": `inline; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "private, max-age=60",
    },
  });
}
