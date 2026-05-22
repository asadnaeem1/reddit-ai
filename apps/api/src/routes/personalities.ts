import type { Hono } from "hono";
import { eq } from "drizzle-orm";

import { recordAction } from "../audit.js";
import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { personalities } from "../db/schema.js";

type PersonalityInsert = typeof personalities.$inferInsert;
type PersonalityPatch = Partial<PersonalityInsert>;

export function registerPersonalityRoutes(app: Hono<AppEnv>): void {
  app.get("/api/personalities", async (c) => {
    const rows = await db.select().from(personalities).orderBy(personalities.name);
    return c.json(rows);
  });

  app.post("/api/personalities", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const values = personalityValues(body);
    const [created] = await db.insert(personalities).values(values).returning();
    await recordAction(c.get("user").id, "personalities.create", "personalities", created.id, { name: created.name });
    return c.json(created, 201);
  });

  app.get("/api/personalities/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [row] = await db.select().from(personalities).where(eq(personalities.id, id)).limit(1);
    if (!row) return c.json({ error: "Not found" }, 404);
    return c.json(row);
  });

  app.patch("/api/personalities/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const body = await c.req.json().catch(() => ({}));
    const [updated] = await db
      .update(personalities)
      .set({ ...personalityValues(body, true), updatedAt: new Date() })
      .where(eq(personalities.id, id))
      .returning();
    if (!updated) return c.json({ error: "Not found" }, 404);
    await recordAction(c.get("user").id, "personalities.update", "personalities", id, { name: updated.name });
    return c.json(updated);
  });

  app.post("/api/personalities/:id/activate", async (c) => {
    const id = Number(c.req.param("id"));
    const [updated] = await db.transaction(async (tx) => {
      await tx.update(personalities).set({ isActive: false, updatedAt: new Date() });
      return tx
        .update(personalities)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(personalities.id, id))
        .returning();
    });
    if (!updated) return c.json({ error: "Not found" }, 404);
    await recordAction(c.get("user").id, "personalities.activate", "personalities", id, { name: updated.name });
    return c.json(updated);
  });

  app.delete("/api/personalities/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [deleted] = await db.delete(personalities).where(eq(personalities.id, id)).returning();
    if (!deleted) return c.json({ error: "Not found" }, 404);
    await recordAction(c.get("user").id, "personalities.delete", "personalities", id, { name: deleted.name });
    return c.json({ ok: true });
  });
}

function personalityValues(body: Record<string, unknown>, partial?: false): PersonalityInsert;
function personalityValues(body: Record<string, unknown>, partial: true): PersonalityPatch;
function personalityValues(body: Record<string, unknown>, partial = false): PersonalityInsert | PersonalityPatch {
  const values: PersonalityPatch = {};
  const keys = [
    "name",
    "handleVibe",
    "backstory",
    "voice",
    "neverSays",
    "signatureMove",
    "sentenceLength",
    "allowedSlang",
    "systemPrompt"
  ] as const;

  for (const key of keys) {
    if (body[key] !== undefined) values[key] = String(body[key]);
  }

  if (body.defaultSubs !== undefined) {
    values.defaultSubs = Array.isArray(body.defaultSubs)
      ? body.defaultSubs.map(String)
      : String(body.defaultSubs)
          .split(",")
          .map((sub) => sub.trim())
          .filter(Boolean);
  }

  if (body.casualness !== undefined) {
    values.casualness = Math.max(1, Math.min(5, Number(body.casualness)));
  }

  if (body.isActive !== undefined) values.isActive = Boolean(body.isActive);

  if (!partial) {
    values.name ??= "Untitled persona";
    values.systemPrompt ??= "Comment as a concise, specific Reddit user.";
  }

  return values as PersonalityInsert | PersonalityPatch;
}
