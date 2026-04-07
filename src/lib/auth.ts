import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";

const AUTH_COOKIE_NAME = "family_admin_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export type AdminSession = {
  adminId: string;
  username: string;
  role: "ADMIN";
};

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }

  return new TextEncoder().encode(secret);
}

async function verifyToken(token?: string) {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getAuthSecret());

    if (
      typeof payload.adminId !== "string" ||
      typeof payload.username !== "string" ||
      payload.role !== "ADMIN"
    ) {
      return null;
    }

    return {
      adminId: payload.adminId,
      username: payload.username,
      role: "ADMIN",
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

export async function setSessionCookie(response: NextResponse, session: AdminSession) {
  const token = await createSessionToken(session);

  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export { AUTH_COOKIE_NAME };
