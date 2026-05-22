import type { Personality } from "../db/schema.js";

export function renderTemplate(template: string, variables: Record<string, unknown>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const value = variables[key];
    if (value === undefined || value === null) return "";
    if (Array.isArray(value)) return value.join(", ");
    if (typeof value === "object") return JSON.stringify(value, null, 2);
    return String(value);
  });
}

export function personalityPrompt(personality: Personality): string {
  return [
    `Name: ${personality.name}`,
    `Handle vibe: ${personality.handleVibe}`,
    `Backstory: ${personality.backstory}`,
    `Voice: ${personality.voice}`,
    `Default subs: ${personality.defaultSubs.join(", ")}`,
    `Never says: ${personality.neverSays}`,
    `Signature move: ${personality.signatureMove}`,
    "",
    personality.systemPrompt
  ]
    .filter(Boolean)
    .join("\n");
}

export function composeTaskPrompt(
  taskPrompt: string,
  personality: Personality,
  variables: Record<string, unknown>
): string {
  const persona = personalityPrompt(personality);
  const rendered = renderTemplate(taskPrompt, {
    ...variables,
    personality_prompt: persona
  });

  if (taskPrompt.includes("{{personality_prompt}}")) return rendered;

  return `${rendered}

---
You are commenting as this persona:
${persona}`;
}
