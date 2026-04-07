import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/lib/auth";
import { findTreeRoot } from "@/lib/tree";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ message: "未授权" }, { status: 401 });
  }

  const root = await findTreeRoot();

  return NextResponse.json({ root });
}
