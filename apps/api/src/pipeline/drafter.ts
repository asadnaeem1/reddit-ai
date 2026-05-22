import { config } from "../config.js";
import type { Candidate, Personality } from "../db/schema.js";
import { generateText } from "../llm/ollama.js";
import { getActivePrompt } from "./prompts.js";
import { composeTaskPrompt } from "./template.js";

export type DraftResult = {
  text: string;
  promptVersionId: number | null;
};

export async function draftReply(
  candidate: Candidate,
  personality: Personality,
  topComments: string[],
  variantIndex: number
): Promise<DraftResult> {
  const prompt = await getActivePrompt("drafter");
  const rendered = composeTaskPrompt(prompt.content, personality, {
    subreddit: candidate.subreddit,
    title: candidate.title,
    body: candidate.body,
    top_comments: topComments.length > 0 ? topComments.map((comment, index) => `${index + 1}. ${comment}`).join("\n") : "[]",
    variant_index: variantIndex
  });

  const text = await generateText({
    kind: "drafter",
    promptVersionId: prompt.currentVersionId,
    candidateId: candidate.id,
    prompt: rendered,
    model: config.ollamaModelDrafter,
    temperature: config.ollamaTemperatureDrafter
  });

  return {
    text: text.trim(),
    promptVersionId: prompt.currentVersionId
  };
}
