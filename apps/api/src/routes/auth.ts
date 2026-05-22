import type { Hono } from "hono";
import { eq } from "drizzle-orm";

import { recordAction } from "../audit.js";
import { createSession, destroySession, type AppEnv } from "../auth/session.js";
import { verifyPassword } from "../auth/password.js";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";

export function registerPublicAuthRoutes(app: Hono<AppEnv>): void {
  app.post("/api/auth/login", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const username = String(body.username ?? "");
    const password = String(body.password ?? "");

    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return c.json({ error: "Invalid username or password" }, 401);
    }

    await createSession(c, user.id);
    await recordAction(user.id, "auth.login", "users", user.id, {});
    return c.json({ user: { id: user.id, username: user.username } });
  });
}

export function registerProtectedAuthRoutes(app: Hono<AppEnv>): void {
  app.post("/api/auth/logout", async (c) => {
    const user = c.get("user");
    await destroySession(c);
    await recordAction(user.id, "auth.logout", "users", user.id, {});
    return c.json({ ok: true });
  });

  app.get("/api/auth/me", (c) => {
    const user = c.get("user");
    return c.json({ user: { id: user.id, username: user.username } });
  });
}
