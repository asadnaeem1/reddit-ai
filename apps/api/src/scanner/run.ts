import { eq, inArray } from "drizzle-orm";

import { config } from "../config.js";
import { db } from "../db/client.js";
import { appState, candidates, subreddits, type Candidate, type Subreddit } from "../db/schema.js";
import { processCandidate } from "../pipeline/index.js";
import { fetchSubredditNew, fetchTopComments } from "./reddit.js";

let scannerRunning = false;

type ScannerRunOptions = {
  force?: boolean;
};

export type ScannerRunResult = {
  skipped: boolean;
  reason?: string;
  subredditsChecked: number;
  fetchedPosts: number;
  insertedCandidates: number;
  processedCandidates: number;
  rejectedCandidates: number;
  draftedCandidates: number;
  draftsCreated: number;
  errors: Array<{ subreddit: string; candidateId?: number; title?: string; error: string }>;
};

export async function runScannerOnce(options: ScannerRunOptions = {}): Promise<ScannerRunResult> {
  return withScannerLock(() => runScannerOnceUnlocked(options));
}

async function runScannerOnceUnlocked(options: ScannerRunOptions = {}): Promise<ScannerRunResult> {
  const [state] = await db.select().from(appState).where(eq(appState.id, 1)).limit(1);
  if (state?.scannerPaused) {
    return emptyResult(true, "scanner_paused");
  }

  const dueSubs = await getDueSubreddits(Boolean(options.force));
  const result = emptyResult(false);
  result.subredditsChecked = dueSubs.length;
  const candidatesToProcess: Candidate[] = [];
  const candidateIdsToProcess = new Set<number>();

  for (const subreddit of dueSubs) {
    try {
      const posts = await fetchSubredditNew(subreddit.name);
      result.fetchedPosts += posts.length;
      if (posts.length === 0) {
        await db.update(subreddits).set({ lastPolledAt: new Date() }).where(eq(subreddits.id, subreddit.id));
        continue;
      }

      const insertedCandidates = await db
        .insert(candidates)
        .values(
          posts.map((post) => ({
            redditPostId: post.redditPostId,
            subreddit: post.subreddit,
            title: post.title,
            body: post.body,
            author: post.author,
            score: post.score,
            numComments: post.numComments,
            permalink: post.permalink,
            createdUtc: post.createdUtc,
            status: "new" as const
          }))
        )
        .onConflictDoNothing({ target: candidates.redditPostId })
        .returning();
      result.insertedCandidates += insertedCandidates.length;

      const postIds = posts.map((post) => post.redditPostId);
      const fetchedCandidates = await db.select().from(candidates).where(inArray(candidates.redditPostId, postIds));
      const candidatesByPostId = new Map(fetchedCandidates.map((candidate) => [candidate.redditPostId, candidate]));

      for (const post of posts) {
        const candidate = candidatesByPostId.get(post.redditPostId);
        if (!candidate || !["new", "rated"].includes(candidate.status) || candidateIdsToProcess.has(candidate.id)) {
          continue;
        }

        candidatesToProcess.push(candidate);
        candidateIdsToProcess.add(candidate.id);
      }

      await db.update(subreddits).set({ lastPolledAt: new Date() }).where(eq(subreddits.id, subreddit.id));
    } catch (error) {
      result.errors.push({
        subreddit: subreddit.name,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  for (const candidate of candidatesToProcess.slice(0, config.scannerMaxCandidatesPerRun)) {
    await processInsertedCandidate(candidate, result);
  }

  return result;
}

async function withScannerLock(run: () => Promise<ScannerRunResult>): Promise<ScannerRunResult> {
  if (scannerRunning) return emptyResult(true, "scanner_already_running");
  scannerRunning = true;
  try {
    return await run();
  } finally {
    scannerRunning = false;
  }
}

async function processInsertedCandidate(candidate: Candidate, result: ScannerRunResult): Promise<void> {
  try {
    result.processedCandidates += 1;
    const topComments = await fetchTopComments(candidate.permalink);
    const pipelineResult = await processCandidate(candidate, topComments);
    result.draftsCreated += pipelineResult.draftsCreated;
    if (pipelineResult.status === "drafted") {
      result.draftedCandidates += 1;
    } else {
      result.rejectedCandidates += 1;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    result.errors.push({
      subreddit: candidate.subreddit,
      candidateId: candidate.id,
      title: candidate.title,
      error: message
    });

    await db
      .update(candidates)
      .set({
        raterReason: `Pipeline error: ${message}`.slice(0, 500),
        status: "rejected"
      })
      .where(eq(candidates.id, candidate.id));
    result.rejectedCandidates += 1;
  }
}

async function getDueSubreddits(force: boolean): Promise<Subreddit[]> {
  if (force) {
    return db.select().from(subreddits).where(eq(subreddits.enabled, true));
  }

  const now = new Date();
  const rows = await db.select().from(subreddits).where(eq(subreddits.enabled, true));
  return rows.filter((subreddit) => {
    if (!subreddit.lastPolledAt) return true;
    const nextPoll = new Date(subreddit.lastPolledAt.getTime() + subreddit.pollIntervalMin * 60_000);
    return nextPoll <= now;
  });
}

function emptyResult(skipped: boolean, reason?: string): ScannerRunResult {
  return {
    skipped,
    reason,
    subredditsChecked: 0,
    fetchedPosts: 0,
    insertedCandidates: 0,
    processedCandidates: 0,
    rejectedCandidates: 0,
    draftedCandidates: 0,
    draftsCreated: 0,
    errors: []
  };
}
