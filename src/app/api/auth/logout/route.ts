import { NextRequest, NextResponse } from "next/server";

import { clearSessionCookie, getRequestOrigin, getSessionFromRequest } from "@/lib/auth";
import { logAdminAction } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  const response = NextResponse.redirect(new URL("/login", getRequestOrigin(request)));

  clearSessionCookie(request, response);

  if (session) {
    await logAdminAction({
      operatorAdminId: session.adminId,
      actionType: "DELETE",
      targetType: "AUTH",
      payloadSnapshot: {
        event: "logout",
      },
    });
  }

  return response;
}
