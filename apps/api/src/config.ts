const env = process.env;

function intEnv(name: string, fallback: number): number {
  const raw = env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function floatEnv(name: string, fallback: number): number {
  const raw = env[name];
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boolEnv(name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (!raw) return fallback;
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

function stringEnv(name: string, fallback: string): string {
  const raw = env[name];
  return raw && raw.trim().length > 0 ? raw : fallback;
}

export const config = {
  databaseUrl: stringEnv("DATABASE_URL", ""),
  adminUsername: stringEnv("ADMIN_USERNAME", "admin"),
  adminPassword: stringEnv("ADMIN_PASSWORD", ""),
  sessionSecret: stringEnv("SESSION_SECRET", "dev-only-change-me"),
  sessionTtlDays: intEnv("SESSION_TTL_DAYS", 7),
  apiPort: intEnv("API_PORT", 3001),
  webBaseUrl: stringEnv("WEB_BASE_URL", "http://localhost:3000"),
  ollamaBaseUrl: stringEnv("OLLAMA_BASE_URL", "http://localhost:11434").replace(/\/$/, ""),
  ollamaModelRater: stringEnv("OLLAMA_MODEL_RATER", "gemma4:latest"),
  ollamaModelDrafter: stringEnv("OLLAMA_MODEL_DRAFTER", "gemma4:latest"),
  ollamaModelHumanizer: stringEnv("OLLAMA_MODEL_HUMANIZER", "gemma4:latest"),
  ollamaTimeoutMs: intEnv("OLLAMA_TIMEOUT_MS", 60_000),
  ollamaQueueTimeoutMs: intEnv("OLLAMA_QUEUE_TIMEOUT_MS", 900_000),
  ollamaMaxRetries: intEnv("OLLAMA_MAX_RETRIES", 1),
  ollamaRetryDelayMs: intEnv("OLLAMA_RETRY_DELAY_MS", 5_000),
  ollamaThink: boolEnv("OLLAMA_THINK", false),
  ollamaMaxTokensRater: intEnv("OLLAMA_MAX_TOKENS_RATER", 160),
  ollamaMaxTokensDrafter: intEnv("OLLAMA_MAX_TOKENS_DRAFTER", 260),
  ollamaMaxTokensHumanizer: intEnv("OLLAMA_MAX_TOKENS_HUMANIZER", 260),
  ollamaTemperatureRater: floatEnv("OLLAMA_TEMPERATURE_RATER", 0.2),
  ollamaTemperatureDrafter: floatEnv("OLLAMA_TEMPERATURE_DRAFTER", 0.8),
  ollamaTemperatureHumanizer: floatEnv("OLLAMA_TEMPERATURE_HUMANIZER", 0.7),
  scannerCronEnabled: boolEnv("SCANNER_CRON_ENABLED", true),
  scannerIntervalMin: intEnv("SCANNER_INTERVAL_MIN", 10),
  scannerMaxCandidatesPerRun: intEnv("SCANNER_MAX_CANDIDATES_PER_RUN", 3),
  redditTimeoutMs: intEnv("REDDIT_TIMEOUT_MS", 15_000),
  raterScoreThreshold: intEnv("RATER_SCORE_THRESHOLD", 6),
  scannerInitialSubs: stringEnv("SCANNER_INITIAL_SUBS", "n8n")
    .split(",")
    .map((sub) => sub.trim())
    .filter(Boolean),
  redditUserAgent: stringEnv(
    "REDDIT_USER_AGENT",
    "reddit-karma-bot/0.1 (local phase-1 scanner)"
  ),
  cookieSecure: env.NODE_ENV === "production"
};

export function assertRequiredConfig(): void {
  if (!config.databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  if (!config.adminPassword) {
    console.warn("ADMIN_PASSWORD is empty. Run seed:admin with a real password before using the dashboard.");
  }
  if (config.sessionSecret.length < 32) {
    console.warn("SESSION_SECRET should be at least 32 characters for non-local use.");
  }
}
