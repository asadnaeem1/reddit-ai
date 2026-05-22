import type { Hono } from "hono";
import { eq } from "drizzle-orm";

import { recordAction } from "../audit.js";
import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { appState } from "../db/schema.js";
import { runScannerOnce } from "../scanner/run.js";

export function registerStateRoutes(app: Hono<AppEnv>): void {
  app.get("/api/state", async (c) => {
    const [state] = await db.select().from(appState).where(eq(appState.id, 1)).limit(1);
    return c.json(state);
  });

  app.post("/api/state/pause", async (c) => {
    const [state] = await db
      .update(appState)
      .set({ scannerPaused: true, updatedAt: new Date() })
      .where(eq(appState.id, 1))
      .returning();
    await recordAction(c.get("user").id, "state.pause", "app_state", 1, {});
    return c.json(state);
  });

  app.post("/api/state/resume", async (c) => {
    const [state] = await db
      .update(appState)
      .set({ scannerPaused: false, updatedAt: new Date() })
      .where(eq(appState.id, 1))
      .returning();
    await recordAction(c.get("user").id, "state.resume", "app_state", 1, {});
    return c.json(state);
  });

  app.post("/api/scanner/run-once", async (c) => {
    const result = await runScannerOnce({ force: true });
    await recordAction(c.get("user").id, "scanner.run_once", "app_state", 1, {
      skipped: result.skipped,
      reason: result.reason,
      subredditsChecked: result.subredditsChecked,
      fetchedPosts: result.fetchedPosts,
      insertedCandidates: result.insertedCandidates,
      processedCandidates: result.processedCandidates,
      rejectedCandidates: result.rejectedCandidates,
      draftedCandidates: result.draftedCandidates,
      draftsCreated: result.draftsCreated,
      errors: result.errors.length
    });
    return c.json(result);
  });
}
