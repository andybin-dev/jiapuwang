import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/lib/auth";
import { buildPaternalSubtree } from "@/lib/tree";

export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ memberId: string }>;
};

export async function GET(request: NextRequest, context: Context) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const { memberId } = await context.params;
  const depthRaw = Number(request.nextUrl.searchParams.get("depth") ?? "5");
  const depth = Math.min(Math.max(Number.isNaN(depthRaw) ? 5 : depthRaw, 1), 8);

  const tree = await buildPaternalSubtree(memberId, depth);

  if (!tree) {
    return NextResponse.json({ message: "根成员不存在" }, { status: 404 });
  }

  return NextResponse.json({
    ...tree,
    depth,
  });
}
