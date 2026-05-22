import { ensureDefaults } from "../db/defaults.js";

await ensureDefaults();
console.log("Seeded default prompts, personality, app state, and initial subreddit.");
process.exit(0);
