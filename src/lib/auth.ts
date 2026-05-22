import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";

const AUTH_COOKIE_NAME = "family_admin_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "VIEWER";

export type AdminSession = {
  adminId: string;
  username: string;
  role: AdminRole;
};

const ROLE_HIERARCHY: Record<AdminRole, number> = {
  SUPER_ADMIN: 4,
  ADMIN: 3,
  EDITOR: 2,
  VIEWER: 1,
};

export function canWrite(session: AdminSession) {
  return ROLE_HIERARCHY[session.role] >= ROLE_HIERARCHY.EDITOR;
}

export function canDelete(session: AdminSession) {
  return ROLE_HIERARCHY[session.role] >= ROLE_HIERARCHY.ADMIN;
}

export function canManageAdmins(session: AdminSession) {
  return session.role === "SUPER_ADMIN";
}

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }

  return new TextEncoder().encode(secret);
}

function parseOptionalBoolean(value: string | undefined) {
  if (value == null) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "") return undefined;
  if (["1", "true", "yes", "y", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "n", "off"].includes(normalized)) return false;
  throw new Error(`Invalid boolean value: ${value}`);
}

function isHttpsRequest(request: NextRequest) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
  }

  const forwarded = request.headers.get("forwarded");
  if (forwarded) {
    // Example: Forwarded: for=192.0.2.60;proto=https;by=203.0.113.43
    return forwarded.toLowerCase().includes("proto=https");
  }

  return request.nextUrl.protocol === "https:";
}

function getCookieSecure(request: NextRequest) {
  const envOverride = parseOptionalBoolean(process.env.AUTH_COOKIE_SECURE);
  if (typeof envOverride === "boolean") return envOverride;
  return isHttpsRequest(request);
}

async function verifyToken(token?: string) {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getAuthSecret());

    const validRoles: AdminRole[] = ["SUPER_ADMIN", "ADMIN", "EDITOR", "VIEWER"];

    if (
      typeof payload.adminId !== "string" ||
      typeof payload.username !== "string" ||
      !validRoles.includes(payload.role as AdminRole)
    ) {
      return null;
    }

    return {
      adminId: payload.adminId,
      username: payload.username,
      role: payload.role as AdminRole,
    } satisfies AdminSession;
  } catch {
    return null;
  }
}

export async function createSessionToken(session: AdminSession) {
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  return verifyToken(token);
}

export async function getSessionFromRequest(request: NextRequest) {
  return verifyToken(request.cookies.get(AUTH_COOKIE_NAME)?.value);
}

export async function requireAdminSession() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return session;
}

export async function setSessionCookie(
  request: NextRequest,
  response: NextResponse,
  session: AdminSession,
) {
  const token = await createSessionToken(session);

  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: getCookieSecure(request),
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(request: NextRequest, response: NextResponse) {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: getCookieSecure(request),
    path: "/",
    maxAge: 0,
  });
}

/**
 * Get the correct origin URL from the request, respecting forwarded headers
 * from reverse proxies (e.g. nginx, Docker port mapping).
 */
export function getRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    return `${proto}://${forwardedHost.split(",")[0]?.trim()}`;
  }
  // Use the Host header directly instead of nextUrl.origin, because
  // nextUrl.origin may be localhost when Next.js rewrites the URL internally.
  const host = request.headers.get("host");
  if (host) {
    const proto = isHttpsRequest(request) ? "https" : "http";
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

export { AUTH_COOKIE_NAME };
