import { config } from "../config.js";
import type { Candidate, Personality } from "../db/schema.js";
import { generateText } from "../llm/ollama.js";
import { getActivePrompt } from "./prompts.js";
import { renderTemplate } from "./template.js";
import { bannedPhrases } from "./banned-phrases.js";

export type HumanizedResult = {
  text: string;
  promptVersionId: number | null;
  flaggedForRegenerate: boolean;
};

export async function humanizeDraft(
  candidate: Candidate,
  personality: Personality,
  draft: string
): Promise<HumanizedResult> {
  const prompt = await getActivePrompt("humanizer");
  const rendered = renderTemplate(prompt.content, {
    persona_name: personality.name,
    persona_backstory: personality.backstory,
    persona_voice: personality.voice,
    casualness: personality.casualness,
    sentence_length: personality.sentenceLength,
    allowed_slang: personality.allowedSlang || "none",
    post_title_and_body: `${candidate.title}\n\n${candidate.body}`.trim(),
    draft
  });

  const output = await generateText({
    kind: "humanizer",
    promptVersionId: prompt.currentVersionId,
    candidateId: candidate.id,
    prompt: rendered,
    model: config.ollamaModelHumanizer,
    temperature: config.ollamaTemperatureHumanizer
  });

  const result = deterministicPostPass(output, draft, personality.casualness);
  return {
    ...result,
    promptVersionId: prompt.currentVersionId
  };
}

export function deterministicPostPass(text: string, originalDraft: string, casualness: number): HumanizedResult {
  let cleaned = text
    .replace(/\u2014/g, " - ")
    .replace(/\u2013/g, " - ")
    .split(/\r?\n/)
    .filter((line) => !/^\s*(\*\*|##|- |\* |> )/.test(line))
    .join("\n");

  for (const phrase of bannedPhrases) {
    cleaned = cleaned.replace(new RegExp(escapeRegExp(phrase), "gi"), "");
  }

  cleaned = cleaned
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\s*["']|["']\s*$/g, "")
    .trim();

  cleaned = cleaned.replace(
    /\s*(you've got this!|best of luck!|wishing you success!)\s*$/i,
    ""
  );

  if (casualness >= 3 && Math.random() < 0.3 && /^[A-Z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  }

  const originalWordCount = wordCount(originalDraft);
  const cleanedWordCount = wordCount(cleaned);
  const flaggedForRegenerate =
    cleanedWordCount > Math.max(220, Math.ceil(originalWordCount * 1.2)) || cleanedWordCount === 0;

  return {
    text: cleaned,
    promptVersionId: null,
    flaggedForRegenerate
  };
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
