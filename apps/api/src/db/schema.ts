import { InferInsertModel, InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar
} from "drizzle-orm/pg-core";

export const promptKindEnum = pgEnum("prompt_kind", ["rater", "drafter", "humanizer"]);
export const candidateStatusEnum = pgEnum("candidate_status", [
  "new",
  "rated",
  "rejected",
  "drafted",
  "approved",
  "discarded"
]);
export const draftStatusEnum = pgEnum("draft_status", ["pending", "approved", "discarded"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 80 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export const appState = pgTable("app_state", {
  id: integer("id").primaryKey().default(1),
  scannerPaused: boolean("scanner_paused").default(false).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});

export const subreddits = pgTable("subreddits", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 80 }).notNull().unique(),
  enabled: boolean("enabled").default(true).notNull(),
  pollIntervalMin: integer("poll_interval_min").default(10).notNull(),
  lastPolledAt: timestamp("last_polled_at", { withTimezone: true })
});

export const personalities = pgTable(
  "personalities",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 120 }).notNull().unique(),
    handleVibe: text("handle_vibe").default("").notNull(),
    backstory: text("backstory").default("").notNull(),
    voice: text("voice").default("").notNull(),
    defaultSubs: text("default_subs")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    neverSays: text("never_says").default("").notNull(),
    signatureMove: text("signature_move").default("").notNull(),
    casualness: integer("casualness").default(3).notNull(),
    sentenceLength: text("sentence_length").default("mixed").notNull(),
    allowedSlang: text("allowed_slang").default("").notNull(),
    systemPrompt: text("system_prompt").notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
  },
  (table) => ({
    activeOnlyOne: uniqueIndex("personalities_single_active_idx")
      .on(table.isActive)
      .where(sql`${table.isActive} = true`)
  })
);

export const prompts = pgTable(
  "prompts",
  {
    id: serial("id").primaryKey(),
    kind: promptKindEnum("kind").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    content: text("content").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    currentVersionId: integer("current_version_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
  },
  (table) => ({
    activeKind: uniqueIndex("prompts_single_active_kind_idx")
      .on(table.kind)
      .where(sql`${table.isActive} = true`)
  })
);

export const promptVersions = pgTable("prompt_versions", {
  id: serial("id").primaryKey(),
  promptId: integer("prompt_id")
    .notNull()
    .references(() => prompts.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export const candidates = pgTable("candidates", {
  id: serial("id").primaryKey(),
  redditPostId: varchar("reddit_post_id", { length: 32 }).notNull().unique(),
  subreddit: varchar("subreddit", { length: 80 }).notNull(),
  title: text("title").notNull(),
  body: text("body").default("").notNull(),
  author: varchar("author", { length: 120 }).default("").notNull(),
  score: integer("score").default(0).notNull(),
  numComments: integer("num_comments").default(0).notNull(),
  permalink: text("permalink").notNull(),
  createdUtc: timestamp("created_utc", { withTimezone: true }).notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
  raterScore: integer("rater_score"),
  raterIntent: text("rater_intent"),
  raterReason: text("rater_reason"),
  status: candidateStatusEnum("status").default("new").notNull()
});

export const drafts = pgTable("drafts", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id")
    .notNull()
    .references(() => candidates.id, { onDelete: "cascade" }),
  personalityId: integer("personality_id")
    .notNull()
    .references(() => personalities.id),
  drafterPromptVersionId: integer("drafter_prompt_version_id").references(() => promptVersions.id),
  humanizerPromptVersionId: integer("humanizer_prompt_version_id").references(() => promptVersions.id),
  variantIndex: integer("variant_index").notNull(),
  rawDraft: text("raw_draft").notNull(),
  humanizedDraft: text("humanized_draft").notNull(),
  editedDraft: text("edited_draft"),
  status: draftStatusEnum("status").default("pending").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});

export const llmCalls = pgTable("llm_calls", {
  id: serial("id").primaryKey(),
  kind: varchar("kind", { length: 40 }).notNull(),
  promptVersionId: integer("prompt_version_id").references(() => promptVersions.id),
  candidateId: integer("candidate_id").references(() => candidates.id, { onDelete: "set null" }),
  model: varchar("model", { length: 120 }).notNull(),
  inputHash: varchar("input_hash", { length: 64 }).notNull(),
  outputExcerpt: text("output_excerpt").default("").notNull(),
  durationMs: integer("duration_ms").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export const actions = pgTable("actions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 80 }).notNull(),
  targetTable: varchar("target_table", { length: 80 }).notNull(),
  targetId: integer("target_id"),
  payload: jsonb("payload").default(sql`'{}'::jsonb`).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export type User = InferSelectModel<typeof users>;
export type Session = InferSelectModel<typeof sessions>;
export type AppState = InferSelectModel<typeof appState>;
export type Subreddit = InferSelectModel<typeof subreddits>;
export type Personality = InferSelectModel<typeof personalities>;
export type Prompt = InferSelectModel<typeof prompts>;
export type PromptVersion = InferSelectModel<typeof promptVersions>;
export type Candidate = InferSelectModel<typeof candidates>;
export type Draft = InferSelectModel<typeof drafts>;
export type NewUser = InferInsertModel<typeof users>;
