export type AppState = {
  id: number;
  scannerPaused: boolean;
  updatedAt: string;
};

export type Candidate = {
  id: number;
  redditPostId: string;
  subreddit: string;
  title: string;
  body: string;
  author: string;
  score: number;
  numComments: number;
  permalink: string;
  createdUtc: string;
  fetchedAt: string;
  raterScore: number | null;
  raterIntent: string | null;
  raterReason: string | null;
  status: string;
};

export type Draft = {
  id: number;
  candidateId: number;
  personalityId: number;
  variantIndex: number;
  rawDraft: string;
  humanizedDraft: string;
  editedDraft: string | null;
  status: "pending" | "approved" | "discarded";
  createdAt: string;
  updatedAt: string;
};

export type Personality = {
  id: number;
  name: string;
  handleVibe: string;
  backstory: string;
  voice: string;
  defaultSubs: string[];
  neverSays: string;
  signatureMove: string;
  casualness: number;
  sentenceLength: string;
  allowedSlang: string;
  systemPrompt: string;
  isActive: boolean;
};

export type Prompt = {
  id: number;
  kind: "rater" | "drafter" | "humanizer";
  name: string;
  content: string;
  isActive: boolean;
  currentVersionId: number | null;
  updatedAt: string;
};

export type PromptVersion = {
  id: number;
  promptId: number;
  content: string;
  createdAt: string;
};

export type Subreddit = {
  id: number;
  name: string;
  enabled: boolean;
  pollIntervalMin: number;
  lastPolledAt: string | null;
};

export type DraftRow = {
  draft: Draft;
  candidate: Candidate;
  personality: Personality;
};

export type PaginatedDraftRows = {
  items: DraftRow[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type ActionLog = {
  id: number;
  userId: number | null;
  action: string;
  targetTable: string;
  targetId: number | null;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type LlmCall = {
  id: number;
  kind: string;
  promptVersionId: number | null;
  candidateId: number | null;
  model: string;
  inputHash: string;
  outputExcerpt: string;
  durationMs: number;
  createdAt: string;
};
