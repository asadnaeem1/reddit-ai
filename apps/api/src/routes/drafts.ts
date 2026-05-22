import type { Hono } from "hono";
import { and, count, desc, eq } from "drizzle-orm";

import { recordAction } from "../audit.js";
import type { AppEnv } from "../auth/session.js";
import { db } from "../db/client.js";
import { candidates, drafts, personalities } from "../db/schema.js";
import { draftReply } from "../pipeline/drafter.js";
import { humanizeDraft } from "../pipeline/humanizer.js";
import { fetchTopComments } from "../scanner/reddit.js";

const draftStatuses = new Set(["pending", "approved", "discarded"]);

export function registerDraftRoutes(app: Hono<AppEnv>): void {
  app.get("/api/drafts", async (c) => {
    const status = c.req.query("status") ?? "pending";
    const filters = draftStatuses.has(status)
      ? and(eq(drafts.status, status as "pending" | "approved" | "discarded"))
      : undefined;
    const pageQuery = c.req.query("page");
    const pageSizeQuery = c.req.query("pageSize");
    const wantsPagination = pageQuery !== undefined || pageSizeQuery !== undefined;

    if (wantsPagination) {
      const requestedPage = clampInt(pageQuery, 1, 1, 10_000);
      const pageSize = clampInt(pageSizeQuery, 10, 1, 50);
      const totalRows = filters
        ? await db.select({ total: count() }).from(drafts).where(filters)
        : await db.select({ total: count() }).from(drafts);
      const total = totalRows[0]?.total ?? 0;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(requestedPage, totalPages);
      const offset = (page - 1) * pageSize;

      const query = db
        .select({ draft: drafts, candidate: candidates, personality: personalities })
        .from(drafts)
        .innerJoin(candidates, eq(drafts.candidateId, candidates.id))
        .innerJoin(personalities, eq(drafts.personalityId, personalities.id))
        .orderBy(desc(drafts.createdAt))
        .limit(pageSize)
        .offset(offset);

      const items = filters ? await query.where(filters) : await query;
      return c.json({
        items,
        page,
        pageSize,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      });
    }

    const query = db
      .select({ draft: drafts, candidate: candidates, personality: personalities })
      .from(drafts)
      .innerJoin(candidates, eq(drafts.candidateId, candidates.id))
      .innerJoin(personalities, eq(drafts.personalityId, personalities.id))
      .orderBy(desc(drafts.createdAt))
      .limit(200);

    const rows = filters ? await query.where(filters) : await query;
    return c.json(rows);
  });

  app.get("/api/drafts/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [row] = await db
      .select({ draft: drafts, candidate: candidates, personality: personalities })
      .from(drafts)
      .innerJoin(candidates, eq(drafts.candidateId, candidates.id))
      .innerJoin(personalities, eq(drafts.personalityId, personalities.id))
      .where(eq(drafts.id, id))
      .limit(1);
    if (!row) return c.json({ error: "Not found" }, 404);
    return c.json(row);
  });

  app.patch("/api/drafts/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const body = await c.req.json().catch(() => ({}));
    const values: Record<string, unknown> = { updatedAt: new Date() };
    if (body.editedDraft !== undefined) values.editedDraft = String(body.editedDraft);
    if (body.status !== undefined && draftStatuses.has(String(body.status))) values.status = String(body.status);

    const [updated] = await db.update(drafts).set(values).where(eq(drafts.id, id)).returning();
    if (!updated) return c.json({ error: "Not found" }, 404);

    if (updated.status === "approved") {
      await db.update(candidates).set({ status: "approved" }).where(eq(candidates.id, updated.candidateId));
    }
    if (updated.status === "discarded") {
      await markCandidateDiscardedIfAllDraftsDiscarded(updated.candidateId);
    }

    await recordAction(c.get("user").id, "drafts.update", "drafts", id, {
      status: updated.status,
      edited: body.editedDraft !== undefined
    });
    return c.json(updated);
  });

  app.post("/api/drafts/:id/regenerate", async (c) => {
    const id = Number(c.req.param("id"));
    const [row] = await db
      .select({ draft: drafts, candidate: candidates, personality: personalities })
      .from(drafts)
      .innerJoin(candidates, eq(drafts.candidateId, candidates.id))
      .innerJoin(personalities, eq(drafts.personalityId, personalities.id))
      .where(eq(drafts.id, id))
      .limit(1);
    if (!row) return c.json({ error: "Not found" }, 404);

    const topComments = await fetchTopComments(row.candidate.permalink);
    const raw = await draftReply(row.candidate, row.personality, topComments, row.draft.variantIndex);
    const humanized = await humanizeDraft(row.candidate, row.personality, raw.text);
    const [updated] = await db
      .update(drafts)
      .set({
        drafterPromptVersionId: raw.promptVersionId,
        humanizerPromptVersionId: humanized.promptVersionId,
        rawDraft: raw.text,
        humanizedDraft: humanized.text,
        editedDraft: null,
        status: "pending",
        updatedAt: new Date()
      })
      .where(eq(drafts.id, id))
      .returning();

    await recordAction(c.get("user").id, "drafts.regenerate", "drafts", id, {});
    return c.json(updated);
  });
}

function clampInt(value: string | undefined, fallback: number, min: number, max: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

async function markCandidateDiscardedIfAllDraftsDiscarded(candidateId: number): Promise<void> {
  const rows = await db.select().from(drafts).where(eq(drafts.candidateId, candidateId));
  if (rows.length > 0 && rows.every((draft) => draft.status === "discarded")) {
    await db.update(candidates).set({ status: "discarded" }).where(eq(candidates.id, candidateId));
  }
}
