import type { Hono } from "hono";
import { SQL, and, desc, eq, gte } from "drizzle-orm";

import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { candidates } from "../db/schema.js";
import { normalizeSubredditName } from "../scanner/reddit.js";

const statuses = new Set(["new", "rated", "rejected", "drafted", "approved", "discarded"]);

export function registerCandidateRoutes(app: Hono<AppEnv>): void {
  app.get("/api/candidates", async (c) => {
    const filters: SQL[] = [];
    const status = c.req.query("status");
    const sub = c.req.query("sub");
    const minScore = c.req.query("min_score");

    if (status && statuses.has(status)) {
      filters.push(eq(candidates.status, status as "new" | "rated" | "rejected" | "drafted" | "approved" | "discarded"));
    }
    if (sub) filters.push(eq(candidates.subreddit, normalizeSubredditName(sub)));
    if (minScore) filters.push(gte(candidates.raterScore, Number(minScore)));

    const query = db.select().from(candidates).orderBy(desc(candidates.fetchedAt)).limit(200);
    const rows = filters.length > 0 ? await query.where(and(...filters)) : await query;
    return c.json(rows);
  });

  app.get("/api/candidates/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [row] = await db.select().from(candidates).where(eq(candidates.id, id)).limit(1);
    if (!row) return c.json({ error: "Not found" }, 404);
    return c.json(row);
  });
}
