import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未登录" }, { status: 401 });
  }

  return NextResponse.json({ session });
}
