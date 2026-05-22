import type { Hono } from "hono";
import { desc } from "drizzle-orm";

import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { actions, llmCalls } from "../db/schema.js";

export function registerAuditRoutes(app: Hono<AppEnv>): void {
  app.get("/api/audit/actions", async (c) => {
    const rows = await db.select().from(actions).orderBy(desc(actions.createdAt)).limit(200);
    return c.json(rows);
  });

  app.get("/api/audit/llm-calls", async (c) => {
    const rows = await db.select().from(llmCalls).orderBy(desc(llmCalls.createdAt)).limit(200);
    return c.json(rows);
  });
}
