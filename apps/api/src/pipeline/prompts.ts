import { and, desc, eq } from "drizzle-orm";

import { db } from "../db/client.js";
import { personalities, prompts, type Personality, type Prompt } from "../db/schema.js";

export async function getActivePersonality(): Promise<Personality> {
  const [personality] = await db
    .select()
    .from(personalities)
    .where(eq(personalities.isActive, true))
    .limit(1);
  if (!personality) throw new Error("No active personality configured");
  return personality;
}

export async function getActivePrompt(kind: "rater" | "drafter" | "humanizer"): Promise<Prompt> {
  const [active] = await db
    .select()
    .from(prompts)
    .where(and(eq(prompts.kind, kind), eq(prompts.isActive, true)))
    .limit(1);
  if (active) return active;

  const [fallback] = await db
    .select()
    .from(prompts)
    .where(eq(prompts.kind, kind))
    .orderBy(desc(prompts.updatedAt))
    .limit(1);
  if (!fallback) throw new Error(`No ${kind} prompt configured`);
  return fallback;
}
