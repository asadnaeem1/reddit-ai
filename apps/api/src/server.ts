import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { assertRequiredConfig, config } from "./config.js";
import { ensureDefaults } from "./db/defaults.js";
import { registerAuditRoutes } from "./routes/audit.js";
import { registerProtectedAuthRoutes, registerPublicAuthRoutes } from "./routes/auth.js";
import { registerCandidateRoutes } from "./routes/candidates.js";
import { registerDraftRoutes } from "./routes/drafts.js";
import { registerPersonalityRoutes } from "./routes/personalities.js";
import { registerPromptRoutes } from "./routes/prompts.js";
import { registerStateRoutes } from "./routes/state.js";
import { registerSubredditRoutes } from "./routes/subreddits.js";
import { startScannerCron } from "./scanner/cron.js";
import { requireAuth, type AppEnv } from "./auth/session.js";

assertRequiredConfig();
await ensureDefaults();

const app = new Hono<AppEnv>();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: config.webBaseUrl,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type"]
  })
);

app.get("/health", (c) => c.json({ ok: true }));

registerPublicAuthRoutes(app);
app.use("/api/*", requireAuth);
registerProtectedAuthRoutes(app);
registerPersonalityRoutes(app);
registerPromptRoutes(app);
registerSubredditRoutes(app);
registerCandidateRoutes(app);
registerDraftRoutes(app);
registerStateRoutes(app);
registerAuditRoutes(app);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((error, c) => {
  console.error(error);
  return c.json({ error: error instanceof Error ? error.message : "Internal server error" }, 500);
});

startScannerCron();

serve(
  {
    fetch: app.fetch,
    port: config.apiPort
  },
  (info) => {
    console.log(`API listening on http://localhost:${info.port}`);
  }
);
