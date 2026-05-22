import type { Hono } from "hono";
import { desc, eq } from "drizzle-orm";

import { recordAction } from "../audit.js";
import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { prompts, promptVersions } from "../db/schema.js";

export function registerPromptRoutes(app: Hono<AppEnv>): void {
  app.get("/api/prompts", async (c) => {
    const kind = c.req.query("kind");
    const rows = kind
      ? await db.select().from(prompts).where(eq(prompts.kind, kind as "rater" | "drafter" | "humanizer")).orderBy(prompts.kind)
      : await db.select().from(prompts).orderBy(prompts.kind);
    return c.json(rows);
  });

  app.get("/api/prompts/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [row] = await db.select().from(prompts).where(eq(prompts.id, id)).limit(1);
    if (!row) return c.json({ error: "Not found" }, 404);
    return c.json(row);
  });

  app.patch("/api/prompts/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const body = await c.req.json().catch(() => ({}));
    const [existing] = await db.select().from(prompts).where(eq(prompts.id, id)).limit(1);
    if (!existing) return c.json({ error: "Not found" }, 404);

    const content = body.content !== undefined ? String(body.content) : existing.content;
    const name = body.name !== undefined ? String(body.name) : existing.name;

    const [updated] = await db.transaction(async (tx) => {
      if (body.isActive === true) {
        await tx.update(prompts).set({ isActive: false, updatedAt: new Date() }).where(eq(prompts.kind, existing.kind));
      }
      const [version] = await tx.insert(promptVersions).values({ promptId: id, content }).returning();
      return tx
        .update(prompts)
        .set({
          name,
          content,
          isActive: body.isActive === undefined ? existing.isActive : Boolean(body.isActive),
          currentVersionId: version.id,
          updatedAt: new Date()
        })
        .where(eq(prompts.id, id))
        .returning();
    });

    await recordAction(c.get("user").id, "prompts.update", "prompts", id, { kind: updated.kind, name: updated.name });
    return c.json(updated);
  });

  app.get("/api/prompts/:id/versions", async (c) => {
    const id = Number(c.req.param("id"));
    const rows = await db
      .select()
      .from(promptVersions)
      .where(eq(promptVersions.promptId, id))
      .orderBy(desc(promptVersions.createdAt));
    return c.json(rows);
  });

  app.post("/api/prompts/:id/rollback/:versionId", async (c) => {
    const id = Number(c.req.param("id"));
    const versionId = Number(c.req.param("versionId"));
    const [version] = await db
      .select()
      .from(promptVersions)
      .where(eq(promptVersions.id, versionId))
      .limit(1);
    if (!version || version.promptId !== id) return c.json({ error: "Version not found" }, 404);

    const [updated] = await db.transaction(async (tx) => {
      const [newVersion] = await tx.insert(promptVersions).values({ promptId: id, content: version.content }).returning();
      return tx
        .update(prompts)
        .set({ content: version.content, currentVersionId: newVersion.id, updatedAt: new Date() })
        .where(eq(prompts.id, id))
        .returning();
    });

    await recordAction(c.get("user").id, "prompts.rollback", "prompts", id, { versionId });
    return c.json(updated);
  });
}
