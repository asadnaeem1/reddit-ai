import type { Hono } from "hono";
import { eq } from "drizzle-orm";

import { recordAction } from "../audit.js";
import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { subreddits } from "../db/schema.js";
import { normalizeSubredditName } from "../scanner/reddit.js";

export function registerSubredditRoutes(app: Hono<AppEnv>): void {
  app.get("/api/subreddits", async (c) => {
    const rows = await db.select().from(subreddits).orderBy(subreddits.name);
    return c.json(rows);
  });

  app.post("/api/subreddits", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const name = normalizeSubredditName(String(body.name ?? ""));
    if (!name) return c.json({ error: "Subreddit name is required" }, 400);

    const [created] = await db
      .insert(subreddits)
      .values({
        name,
        enabled: body.enabled === undefined ? true : Boolean(body.enabled),
        pollIntervalMin: Math.max(1, Number(body.pollIntervalMin ?? 10))
      })
      .onConflictDoUpdate({
        target: subreddits.name,
        set: {
          enabled: body.enabled === undefined ? true : Boolean(body.enabled),
          pollIntervalMin: Math.max(1, Number(body.pollIntervalMin ?? 10))
        }
      })
      .returning();

    await recordAction(c.get("user").id, "subreddits.upsert", "subreddits", created.id, { name });
    return c.json(created, 201);
  });

  app.patch("/api/subreddits/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const body = await c.req.json().catch(() => ({}));
    const values: Record<string, unknown> = {};
    if (body.name !== undefined) values.name = normalizeSubredditName(String(body.name));
    if (body.enabled !== undefined) values.enabled = Boolean(body.enabled);
    if (body.pollIntervalMin !== undefined) values.pollIntervalMin = Math.max(1, Number(body.pollIntervalMin));

    const [updated] = await db.update(subreddits).set(values).where(eq(subreddits.id, id)).returning();
    if (!updated) return c.json({ error: "Not found" }, 404);
    await recordAction(c.get("user").id, "subreddits.update", "subreddits", id, { name: updated.name });
    return c.json(updated);
  });

  app.delete("/api/subreddits/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [deleted] = await db.delete(subreddits).where(eq(subreddits.id, id)).returning();
    if (!deleted) return c.json({ error: "Not found" }, 404);
    await recordAction(c.get("user").id, "subreddits.delete", "subreddits", id, { name: deleted.name });
    return c.json({ ok: true });
  });
}
