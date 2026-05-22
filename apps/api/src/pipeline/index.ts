import { eq } from "drizzle-orm";

import { config } from "../config.js";
import { db } from "../db/client.js";
import { candidates, drafts, type Candidate } from "../db/schema.js";
import { draftReply } from "./drafter.js";
import { humanizeDraft } from "./humanizer.js";
import { getActivePersonality } from "./prompts.js";
import { rateCandidate } from "./rater.js";

export type PipelineResult = {
  candidateId: number;
  raterScore: number;
  raterIntent: string;
  status: "rejected" | "drafted";
  draftsCreated: number;
};

export async function processCandidate(candidate: Candidate, topComments: string[]): Promise<PipelineResult> {
  const personality = await getActivePersonality();
  const hasPassingStoredRating = candidate.status === "rated" && (candidate.raterScore ?? 0) >= config.raterScoreThreshold;
  const rating =
    hasPassingStoredRating
      ? {
          score: candidate.raterScore ?? 0,
          intent: candidate.raterIntent ?? "rated",
          reason: candidate.raterReason ?? ""
      }
      : await rateCandidate(candidate, personality);

  if (!hasPassingStoredRating) {
    const candidateStatus = rating.score >= config.raterScoreThreshold ? "rated" : "rejected";

    await db
      .update(candidates)
      .set({
        raterScore: rating.score,
        raterIntent: rating.intent,
        raterReason: rating.reason,
        status: candidateStatus
      })
      .where(eq(candidates.id, candidate.id));
  }

  if (rating.score < config.raterScoreThreshold) {
    return {
      candidateId: candidate.id,
      raterScore: rating.score,
      raterIntent: rating.intent,
      status: "rejected",
      draftsCreated: 0
    };
  }

  let draftsCreated = 0;
  for (const variantIndex of [1, 2]) {
    const raw = await draftReply(candidate, personality, topComments, variantIndex);
    if (raw.text.trim().toUpperCase() === "OFF_DOMAIN") continue;

    const humanized = await humanizeDraft(candidate, personality, raw.text);

    await db.insert(drafts).values({
      candidateId: candidate.id,
      personalityId: personality.id,
      drafterPromptVersionId: raw.promptVersionId,
      humanizerPromptVersionId: humanized.promptVersionId,
      variantIndex,
      rawDraft: raw.text,
      humanizedDraft: humanized.text,
      status: "pending"
    });
    draftsCreated += 1;
  }

  await db
    .update(candidates)
    .set({ status: draftsCreated > 0 ? "drafted" : "rejected" })
    .where(eq(candidates.id, candidate.id));

  return {
    candidateId: candidate.id,
    raterScore: rating.score,
    raterIntent: rating.intent,
    status: draftsCreated > 0 ? "drafted" : "rejected",
    draftsCreated
  };
}
