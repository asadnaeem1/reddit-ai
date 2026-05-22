import { createHash, randomUUID } from "node:crypto";

import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { SignJWT, jwtVerify } from "jose";
import { and, eq, gt } from "drizzle-orm";

import { config } from "../config.js";
import { db } from "../db/client.js";
import { sessions, users, type Session, type User } from "../db/schema.js";

const SESSION_COOKIE = "rkb_session";
const encoder = new TextEncoder();

export type AppEnv = {
  Variables: {
    user: User;
    session: Session;
  };
};

type SessionJwt = {
  sid: string;
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function secretKey(): Uint8Array {
  return encoder.encode(config.sessionSecret);
}

function expiresAtFromNow(): Date {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + config.sessionTtlDays);
  return expiresAt;
}

async function signSessionToken(userId: number, sessionId: string, expiresAt: Date): Promise<string> {
  return new SignJWT({ sid: sessionId } satisfies SessionJwt)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(secretKey());
}

function setSessionCookie(c: Context, token: string, expiresAt: Date): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "Lax",
    path: "/",
    expires: expiresAt,
    maxAge: config.sessionTtlDays * 24 * 60 * 60
  });
}

export async function createSession(c: Context, userId: number): Promise<void> {
  const sessionId = randomUUID();
  const expiresAt = expiresAtFromNow();
  const token = await signSessionToken(userId, sessionId, expiresAt);

  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt
  });

  setSessionCookie(c, token, expiresAt);
}

export async function destroySession(c: Context): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

export async function verifyRequestSession(c: Context): Promise<{ user: User; session: Session } | null> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;

  let userId: number;
  let sessionId: string;
  try {
    const verified = await jwtVerify<SessionJwt>(token, secretKey());
    userId = Number.parseInt(String(verified.payload.sub ?? ""), 10);
    sessionId = verified.payload.sid;
    if (!Number.isFinite(userId) || !sessionId) return null;
  } catch {
    return null;
  }

  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (!row) return null;

  await refreshIfNeeded(c, row.session, row.user.id, sessionId);
  return row;
}

async function refreshIfNeeded(c: Context, session: Session, userId: number, sessionId: string): Promise<void> {
  const now = Date.now();
  const expires = session.expiresAt.getTime();
  const ttlMs = config.sessionTtlDays * 24 * 60 * 60 * 1000;
  const shouldRefresh = expires - now < ttlMs / 2;

  if (!shouldRefresh) return;

  const expiresAt = expiresAtFromNow();
  const token = await signSessionToken(userId, sessionId, expiresAt);
  await db
    .update(sessions)
    .set({ tokenHash: hashToken(token), expiresAt })
    .where(eq(sessions.id, session.id));
  setSessionCookie(c, token, expiresAt);
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const verified = await verifyRequestSession(c);
  if (!verified) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("user", verified.user);
  c.set("session", verified.session);
  await next();
};
