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
  const depthParam = request.nextUrl.searchParams.get("depth");
  const depth = depthParam === "all" || depthParam === null
    ? null
    : (() => {
        const parsed = Number(depthParam);
        if (Number.isNaN(parsed)) {
          return null;
        }
        return Math.min(Math.max(parsed, 5), 20);
      })();

  const tree = await buildPaternalSubtree(memberId, depth);

  if (!tree) {
    return NextResponse.json({ message: "根成员不存在" }, { status: 404 });
  }

  return NextResponse.json({
    ...tree,
    depth,
  });
}
