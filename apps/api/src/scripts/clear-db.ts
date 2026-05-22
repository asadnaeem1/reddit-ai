import { ensureDefaults } from "../db/defaults.js";
import { sqlClient } from "../db/client.js";

const args = new Set(process.argv.slice(2));
const clearAll = args.has("--all");
const yes = args.has("--yes") || args.has("-y");

if (!yes) {
  console.error(
    [
      "Refusing to clear database without confirmation.",
      "",
      "Usage:",
      "  pnpm db:clear -- --yes        Clear runtime data only.",
      "  pnpm db:clear -- --all --yes  Clear all app data, then reseed defaults.",
      "",
      "Default mode clears: drafts, candidates, llm_calls, actions, sessions.",
      "--all also clears: users, prompts, prompt_versions, personalities, subreddits, app_state.",
      "After --all, run seed:admin again before logging in."
    ].join("\n")
  );
  process.exit(1);
}

if (clearAll) {
  await sqlClient`
    truncate table
      actions,
      llm_calls,
      drafts,
      candidates,
      sessions,
      users,
      prompt_versions,
      prompts,
      personalities,
      subreddits,
      app_state
    restart identity cascade
  `;
  await ensureDefaults();
  console.log("Cleared all app data and reseeded defaults. Run seed:admin before logging in.");
} else {
  await sqlClient`
    truncate table
      actions,
      llm_calls,
      drafts,
      candidates,
      sessions
    restart identity cascade
  `;
  console.log("Cleared runtime data. Preserved users, prompts, personalities, subreddits, and app_state.");
}

await sqlClient.end();
