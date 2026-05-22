import { config } from "../config.js";

export type RedditPost = {
  redditPostId: string;
  subreddit: string;
  title: string;
  body: string;
  author: string;
  score: number;
  numComments: number;
  permalink: string;
  createdUtc: Date;
};

type RedditListing = {
  data?: {
    children?: Array<{
      kind: string;
      data?: Record<string, unknown>;
    }>;
  };
};

export function normalizeSubredditName(rawName: string): string {
  return rawName
    .trim()
    .replace(/^https?:\/\/(www\.)?reddit\.com\/r\//i, "")
    .replace(/^\/?r\//i, "")
    .replace(/[/?#].*$/, "")
    .trim()
    .toLowerCase();
}

export async function fetchSubredditNew(subreddit: string, limit = 50): Promise<RedditPost[]> {
  const name = normalizeSubredditName(subreddit);
  if (!name) return [];

  const url = `https://www.reddit.com/r/${encodeURIComponent(name)}/new.json?limit=${limit}`;
  const response = await fetchReddit(url, `r/${name} new posts`);

  if (!response.ok) {
    throw new Error(`Reddit fetch failed for r/${name}: ${response.status} ${await response.text()}`);
  }

  const listing = (await response.json()) as RedditListing;
  const children = listing.data?.children ?? [];

  return children
    .map((child) => child.data ?? {})
    .filter((data) => typeof data.id === "string")
    .map((data) => ({
      redditPostId: String(data.id),
      subreddit: normalizeSubredditName(String(data.subreddit ?? name)),
      title: String(data.title ?? ""),
      body: String(data.selftext ?? ""),
      author: String(data.author ?? ""),
      score: toInt(data.score),
      numComments: toInt(data.num_comments),
      permalink: String(data.permalink ?? `/r/${name}/comments/${String(data.id)}/`),
      createdUtc: new Date(toInt(data.created_utc) * 1000)
    }));
}

export async function fetchTopComments(permalink: string, limit = 5): Promise<string[]> {
  const normalized = permalink.startsWith("http")
    ? new URL(permalink).pathname
    : permalink;
  const path = normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
  const url = `https://www.reddit.com${path}.json?sort=top&limit=${limit}`;

  const response = await fetchReddit(url, "top comments");

  if (!response.ok) return [];

  const payload = (await response.json()) as RedditListing[];
  const commentsListing = payload[1];
  const children = commentsListing?.data?.children ?? [];

  return children
    .filter((child) => child.kind === "t1")
    .map((child) => String(child.data?.body ?? "").trim())
    .filter((body) => body.length > 0 && body !== "[deleted]" && body !== "[removed]")
    .slice(0, limit);
}

function toInt(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? "0"), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function fetchReddit(url: string, label: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.redditTimeoutMs);

  try {
    return await fetch(url, {
      headers: {
        "User-Agent": config.redditUserAgent,
        Accept: "application/json"
      },
      signal: controller.signal
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Reddit request timed out after ${config.redditTimeoutMs}ms while fetching ${label}`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
