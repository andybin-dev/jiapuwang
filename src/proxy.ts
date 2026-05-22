import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { AUTH_COOKIE_NAME, getRequestOrigin } from "@/lib/auth";

export function proxy(request: NextRequest) {
  const hasSessionCookie = Boolean(request.cookies.get(AUTH_COOKIE_NAME)?.value);

  if (!hasSessionCookie) {
    return NextResponse.redirect(new URL("/login", getRequestOrigin(request)));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/members/:path*", "/relations/:path*", "/tree/:path*", "/materials/:path*", "/logs/:path*", "/admins/:path*"],
};
