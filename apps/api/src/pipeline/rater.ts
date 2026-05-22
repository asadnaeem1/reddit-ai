import { z } from "zod";

import { config } from "../config.js";
import type { Candidate, Personality } from "../db/schema.js";
import { generateText } from "../llm/ollama.js";
import { composeTaskPrompt } from "./template.js";
import { getActivePrompt } from "./prompts.js";

const raterSchema = z.object({
  intent: z.enum(["seeking-advice", "showcasing", "venting", "news", "spam", "other"]),
  score: z.coerce.number().int().min(0).max(10).optional(),
  score_0_to_10: z.coerce.number().int().min(0).max(10).optional(),
  reason: z.string().min(1).max(240)
});

export type RaterResult = {
  intent: "seeking-advice" | "showcasing" | "venting" | "news" | "spam" | "other";
  score: number;
  reason: string;
};

export async function rateCandidate(candidate: Candidate, personality: Personality): Promise<RaterResult> {
  const prompt = await getActivePrompt("rater");
  const ageMin = Math.max(0, Math.round((Date.now() - candidate.createdUtc.getTime()) / 60_000));
  const rendered = composeTaskPrompt(prompt.content, personality, {
    subreddit: candidate.subreddit,
    title: candidate.title,
    body: candidate.body,
    score: candidate.score,
    age_min: ageMin,
    num_comments: candidate.numComments
  });

  const output = await generateText({
    kind: "rater",
    promptVersionId: prompt.currentVersionId,
    candidateId: candidate.id,
    prompt: rendered,
    model: config.ollamaModelRater,
    temperature: config.ollamaTemperatureRater
  });

  return parseRaterOutput(output);
}

function parseRaterOutput(output: string): RaterResult {
  const jsonText = extractJsonObject(output);
  const parsed = raterSchema.parse(JSON.parse(jsonText));
  const score = parsed.score ?? parsed.score_0_to_10;
  if (score === undefined) throw new Error("Rater response omitted score");
  return {
    intent: parsed.intent,
    score,
    reason: parsed.reason
  };
}

function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) throw new Error(`Rater did not return JSON: ${text.slice(0, 200)}`);
  return match[0];
}
