import { createHash } from "node:crypto";

import { config } from "../config.js";
import { db } from "../db/client.js";
import { llmCalls } from "../db/schema.js";
import { enqueueOllamaJob, getOllamaQueueDepth, sleep } from "./queue.js";

type GenerateArgs = {
  kind: "rater" | "drafter" | "humanizer";
  promptVersionId: number | null;
  candidateId: number | null;
  prompt: string;
  model: string;
  temperature: number;
};

type OllamaGenerateResponse = {
  response?: string;
  error?: string;
  done_reason?: string;
  total_duration?: number;
  eval_count?: number;
};

export async function generateText(args: GenerateArgs): Promise<string> {
  const startedAt = Date.now();
  const inputHash = createHash("sha256").update(args.prompt).digest("hex");
  let outputExcerpt = "";

  try {
    const output = await enqueueOllamaJob(() => generateWithRetries(args));
    outputExcerpt = output.slice(0, 1200);
    return output;
  } catch (error) {
    const message = normalizeErrorMessage(error);
    outputExcerpt = `ERROR: ${message}`.slice(0, 1200);
    throw error;
  } finally {
    await db.insert(llmCalls).values({
      kind: args.kind,
      promptVersionId: args.promptVersionId,
      candidateId: args.candidateId,
      model: args.model,
      inputHash,
      outputExcerpt,
      durationMs: Date.now() - startedAt
    });
  }
}

async function generateWithRetries(args: GenerateArgs): Promise<string> {
  let lastError: unknown;
  const attempts = config.ollamaMaxRetries + 1;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await callOllama(args, attempt);
    } catch (error) {
      lastError = error;
      if (attempt < attempts && shouldRetry(error)) {
        await sleep(config.ollamaRetryDelayMs);
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function callOllama(args: GenerateArgs, attempt: number): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.ollamaTimeoutMs);

  try {
    const response = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: args.model,
        prompt: args.prompt,
        stream: false,
        think: config.ollamaThink,
        format: args.kind === "rater" ? "json" : undefined,
        options: {
          temperature: args.temperature,
          num_predict: maxTokensForKind(args.kind)
        }
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Ollama ${response.status}: ${text}`);
    }

    const payload = (await response.json()) as OllamaGenerateResponse;
    if (payload.error) throw new Error(payload.error);

    const output = (payload.response ?? "").trim();
    if (!output) {
      throw new Error(
        `Ollama returned an empty response for ${args.kind} on attempt ${attempt}; queue_depth=${getOllamaQueueDepth()} think=${config.ollamaThink} done_reason=${payload.done_reason ?? "unknown"} eval_count=${payload.eval_count ?? "unknown"}`
      );
    }

    return output;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Ollama request timed out after ${config.ollamaTimeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function shouldRetry(error: unknown): boolean {
  const message = normalizeErrorMessage(error).toLowerCase();
  if (message.includes("requires more system memory")) return false;
  return (
    message.includes("empty response") ||
    message.includes("timed out") ||
    message.includes("aborted") ||
    message.includes("fetch failed")
  );
}

function normalizeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === "AbortError") {
    return `Ollama request timed out after ${config.ollamaTimeoutMs}ms`;
  }
  return error instanceof Error ? error.message : String(error);
}

function maxTokensForKind(kind: GenerateArgs["kind"]): number {
  if (kind === "rater") return config.ollamaMaxTokensRater;
  if (kind === "drafter") return config.ollamaMaxTokensDrafter;
  return config.ollamaMaxTokensHumanizer;
}
