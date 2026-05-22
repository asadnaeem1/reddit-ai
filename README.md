# Reddit AI Comment Assistant

A local-first dashboard for finding relevant Reddit posts and drafting human-reviewed replies with persona-aware AI.

The project starts with comment assistance: scan selected subreddits, rate posts for reply-worthiness, generate draft comments in a chosen personality, humanize them, and review everything in a dashboard before doing anything on Reddit.

It does not post to Reddit yet. OAuth posting and a post generator are planned next.

## Demo

![Reddit AI Comment Assistant demo](project-demo.gif)

## What It Does

Reddit AI Comment Assistant helps a single operator build a consistent Reddit presence without giving an AI permission to post automatically.

The workflow is:

1. Add target subreddits.
2. Run the scanner or let the cron scanner poll enabled subreddits.
3. Rate new posts with a local Ollama model.
4. Draft two reply variants for posts that pass the score threshold.
5. Humanize the drafts to reduce generic LLM phrasing.
6. Review, edit, approve, discard, or regenerate drafts in the dashboard.
7. Keep an audit trail of scanner actions, prompt usage, and LLM calls.

## Current Use Case

The first use case is comment assistance for founders, builders, freelancers, and operators who want to reply to relevant Reddit conversations faster while keeping human control.

The app is designed for:

- Finding posts in active communities worth responding to.
- Drafting comments that match a selected persona.
- Keeping replies under human review before publishing.
- Testing different personalities, subreddit targets, and prompts.
- Building a reusable workflow before adding Reddit OAuth.

## Features

### Scanner

- Scans enabled subreddits through Reddit public JSON endpoints.
- Supports manual "Run once" from the dashboard.
- Optional cron scanner.
- Stores fetched Reddit posts as candidates.
- Deduplicates posts by Reddit post id.
- Shows recent scanned posts in the inbox.
- Recent scanned posts section is collapsible.
- Supports pause/resume from a global kill switch.
- Reddit request timeout prevents stuck scanner runs.

### Subreddit Targeting

- Dashboard page for subreddit management.
- Add, remove, enable, or disable subreddits.
- Configure poll interval per subreddit.
- Sidebar shows currently active subreddit targets.
- Seeded personality subreddits can be kept inactive until you enable them.

### Personalities

- Dashboard page for personality management.
- Create, edit, delete, and activate personalities.
- Only one personality is active at a time.
- Personality fields include:
  - name
  - handle vibe
  - backstory
  - voice
  - default subreddits
  - phrases to avoid
  - signature move
  - casualness
  - sentence length
  - allowed slang
  - system prompt
- Sidebar shows the currently active personality.
- Draft cards show which personality generated the reply.

### Prompt Management

- Editable prompts for:
  - rater
  - drafter
  - humanizer
- Prompt saves create prompt versions.
- Prompt rollback support.
- Rater, drafter, and humanizer prompts are combined with the active personality at runtime.

### AI Pipeline

- Runs entirely through local Ollama.
- Separate model settings for rater, drafter, and humanizer.
- One-at-a-time in-process LLM queue to avoid overloading Ollama.
- Rater returns intent, score, and reason.
- Drafter creates two reply variants.
- Humanizer rewrites drafts using persona-aware rules.
- Deterministic cleanup pass removes common AI artifacts and banned phrases.
- Failed pipeline steps are recorded on the candidate.

### Draft Inbox

- Paginated pending draft inbox.
- Full Reddit post title, subreddit, score, intent, persona, post date, and generated date.
- Click a draft title to expand the full Reddit post text.
- Toggle raw draft vs humanized draft.
- Edit the humanized draft before approval.
- Save edits.
- Mark approved.
- Discard.
- Regenerate.
- Open the original Reddit post externally.

### Approved Posts

- Dedicated approved posts page.
- Paginated list of approved drafts.
- Shows the final approved reply.
- Draft titles can be clicked to reveal the full Reddit post text.
- Useful as a queue for manually posting approved replies while OAuth posting is not implemented.

### Audit and Observability

- Audit log page for dashboard actions.
- LLM call log with model, prompt version, candidate id, output excerpt, and duration.
- Scanner run results show fetched, inserted, processed, drafted, rejected, and error counts.
- Database clear script for local reset workflows.

### Auth

- Single-admin login.
- Password hashing with bcrypt.
- HTTP-only session cookie.
- No public registration.

## Upcoming

Planned future implementation:

- Reddit OAuth connection for the operator account.
- "Post to Reddit" button on approved drafts.
- Posted-comment tracking.
- Karma and score refresh cron for posted comments.
- Rate limits and auto-pause rules for posting.
- Post generator for creating original Reddit submissions, not only comments.
- Better approval states for manually posted vs OAuth-posted replies.
- Per-subreddit personality routing.
- Multiple Reddit accounts with a persona-to-account assignment matrix.
- More analytics around which subreddits, personas, and prompts produce useful drafts.
- Safer queue controls for long-running local models.
- Import/export for personalities and prompt packs.

## Safety Model

The app is intentionally human-in-the-loop.

Current behavior:

- No automatic Reddit posting.
- No vote manipulation.
- No auto-reply loop.
- No hidden multi-account orchestration.
- All generated comments require manual review.
- A kill switch can pause scanning and drafting.
- LLM calls and dashboard actions are logged.

If you add OAuth posting, keep strict rate limits, manual approval, and clear account boundaries.

## Tech Stack

- TypeScript
- Hono API
- Next.js app router
- Tailwind CSS
- Drizzle ORM
- Postgres or Neon
- Ollama for local inference
- node-cron for scanner scheduling
- pnpm workspaces

## Repo Structure

```text
reddit-karma-bot/
  apps/
    api/        Hono API, scanner, pipeline, auth, Drizzle schema
    web/        Next.js dashboard
  scripts/      local helper scripts
  package.json  workspace scripts
```

## Requirements

- Node.js 20+
- Corepack enabled
- pnpm 9
- Postgres database, local or hosted
- Ollama running locally
- An Ollama model pulled locally, for example `gemma4:e2b`

## Setup

Clone the repo and install dependencies:

```bash
corepack enable
corepack pnpm install
```

Create your local environment file:

```bash
cp .env.example .env
```

Edit `.env` with:

- `DATABASE_URL`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `SESSION_SECRET`
- Ollama model names
- scanner settings
- Reddit user agent

Push the database schema:

```bash
corepack pnpm db:push
```

Seed default prompts, personalities, subreddits, and the admin user:

```bash
corepack pnpm seed:prompts
corepack pnpm seed:admin
```

Start the app:

```bash
corepack pnpm dev
```

Open:

- Dashboard: `http://localhost:3000`
- API health check: `http://localhost:3001/health`

## Scripts

```bash
corepack pnpm dev          # run API and web together
corepack pnpm dev:api      # run API only
corepack pnpm dev:web      # run web only
corepack pnpm build        # production build
corepack pnpm start        # run production build
corepack pnpm typecheck    # TypeScript checks
corepack pnpm db:push      # push Drizzle schema
corepack pnpm db:studio    # open Drizzle Studio
corepack pnpm seed:admin   # seed admin user
corepack pnpm seed:prompts # seed prompts and personalities
corepack pnpm db:clear -- --yes
```

To clear all app data and reseed defaults:

```bash
corepack pnpm db:clear -- --all --yes
```

After `--all`, seed the admin user again.

## Configuration Notes

Important environment variables:

- `DATABASE_URL`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `SESSION_SECRET`
- `OLLAMA_BASE_URL`
- `OLLAMA_MODEL_RATER`
- `OLLAMA_MODEL_DRAFTER`
- `OLLAMA_MODEL_HUMANIZER`
- `OLLAMA_TIMEOUT_MS`
- `SCANNER_CRON_ENABLED`
- `SCANNER_INTERVAL_MIN`
- `SCANNER_MAX_CANDIDATES_PER_RUN`
- `REDDIT_TIMEOUT_MS`
- `RATER_SCORE_THRESHOLD`
- `SCANNER_INITIAL_SUBS`
- `REDDIT_USER_AGENT`

## Status

This is an early local-first project. It is usable for comment drafting and review, but it is not a fully automated Reddit client.

The next major milestone is Reddit OAuth with a controlled posting flow for approved drafts.
