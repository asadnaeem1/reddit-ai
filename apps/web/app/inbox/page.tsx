"use client";

import { ChevronDown, ChevronUp, ExternalLink, Play, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardShell } from "../../components/DashboardShell";
import { DraftCard } from "../../components/DraftCard";
import { buttonClass, secondaryButtonClass } from "../../components/Field";
import { InlineLoader, PanelLoader } from "../../components/Loading";
import { PaginationControls } from "../../components/PaginationControls";
import { apiFetch, redditUrl } from "../../lib/api";
import type { Candidate, Draft, DraftRow, PaginatedDraftRows } from "../../lib/types";

const PAGE_SIZE = 10;

type ScannerResult = {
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

export default function InboxPage() {
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [recentLoading, setRecentLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginatedDraftRows | null>(null);
  const [scannerResult, setScannerResult] = useState<ScannerResult | null>(null);
  const [recentCandidates, setRecentCandidates] = useState<Candidate[]>([]);

  async function load(targetPage = page) {
    setLoading(true);
    try {
      const response = await apiFetch<PaginatedDraftRows>(
        `/api/drafts?status=pending&page=${targetPage}&pageSize=${PAGE_SIZE}`
      );
      setRows(response.items);
      setPagination(response);
      setPage(response.page);
    } finally {
      setLoading(false);
    }
  }

  async function loadRecentCandidates() {
    setRecentLoading(true);
    try {
      const response = await apiFetch<Candidate[]>("/api/candidates");
      setRecentCandidates(response.slice(0, 10));
    } finally {
      setRecentLoading(false);
    }
  }

  useEffect(() => {
    Promise.all([load(), loadRecentCandidates()]).catch(() => undefined);
  }, []);

  async function runScanner() {
    setRunning(true);
    setScannerResult(null);
    try {
      const result = await apiFetch<ScannerResult>("/api/scanner/run-once", { method: "POST" });
      setScannerResult(result);
      await load(1);
      await loadRecentCandidates();
    } finally {
      setRunning(false);
    }
  }

  async function refreshFeed() {
    setRefreshing(true);
    try {
      await Promise.all([load(page), loadRecentCandidates()]);
    } finally {
      setRefreshing(false);
    }
  }

  async function updateDraft(id: number, body: Partial<Draft>) {
    await apiFetch(`/api/drafts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    });
    await load(page);
  }

  async function regenerate(id: number) {
    await apiFetch(`/api/drafts/${id}/regenerate`, { method: "POST" });
    await load(page);
  }

  return (
    <DashboardShell>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Draft Inbox</h1>
          <p className="text-sm text-neutral-600">Pending humanized replies from the active subreddit scanner.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={secondaryButtonClass} onClick={refreshFeed} disabled={refreshing || loading} title="Refresh inbox">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh feed
          </button>
          <button className={buttonClass} onClick={runScanner} disabled={running} title="Run scanner once">
            {running ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run once
          </button>
        </div>
      </div>

      {scannerResult ? (
        <div className="mb-5 rounded-md border border-line bg-white p-3 text-sm text-neutral-700">
          {scannerResult.skipped ? (
            <>
              Scanner skipped: {formatScannerReason(scannerResult.reason)}.
            </>
          ) : (
            <>
              Checked {scannerResult.subredditsChecked} active subreddits. Fetched {scannerResult.fetchedPosts}, inserted{" "}
              {scannerResult.insertedCandidates}, processed {scannerResult.processedCandidates}, drafted{" "}
              {scannerResult.draftedCandidates}, rejected {scannerResult.rejectedCandidates}, created{" "}
              {scannerResult.draftsCreated} drafts.
            </>
          )}
          {scannerResult.errors.length > 0 ? <ScannerErrors errors={scannerResult.errors} /> : null}
        </div>
      ) : null}

      <RecentCandidatesPanel candidates={recentCandidates} loading={recentLoading} />

      {loading ? <PanelLoader label="Loading pending drafts" /> : null}
      {!loading && rows.length === 0 ? (
        <div className="rounded-md border border-line bg-white p-8 text-center text-neutral-600">
          No pending drafts yet. Recent scanned posts show what loaded and whether they are waiting on rating or drafting.
        </div>
      ) : null}

      {pagination ? (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          label="pending drafts"
          onPrevious={() => load(page - 1)}
          onNext={() => load(page + 1)}
        />
      ) : null}

      <div className="space-y-4">
        {rows.map((row) => (
          <DraftCard
            key={row.draft.id}
            row={row}
            onSave={(editedDraft) => updateDraft(row.draft.id, { editedDraft })}
            onApprove={(editedDraft) => updateDraft(row.draft.id, { editedDraft, status: "approved" })}
            onDiscard={() => updateDraft(row.draft.id, { status: "discarded" })}
            onRegenerate={() => regenerate(row.draft.id)}
          />
        ))}
      </div>

      {pagination && rows.length > 0 ? (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          label="pending drafts"
          onPrevious={() => load(page - 1)}
          onNext={() => load(page + 1)}
        />
      ) : null}
    </DashboardShell>
  );
}

function ScannerErrors({
  errors
}: {
  errors: Array<{ subreddit: string; candidateId?: number; title?: string; error: string }>;
}) {
  return (
    <div className="mt-3 rounded-md border border-rust/30 bg-red-50 p-3 text-rust">
      <div className="mb-2 font-medium">{errors.length} scanner error(s)</div>
      <ul className="space-y-2">
        {errors.map((error, index) => (
          <li key={`${error.candidateId ?? error.subreddit}-${index}`}>
            <div className="font-medium">
              r/{error.subreddit}
              {error.candidateId ? ` candidate #${error.candidateId}` : ""}
              {error.title ? ` - ${error.title}` : ""}
            </div>
            <pre className="whitespace-pre-wrap text-xs text-red-700">{error.error}</pre>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecentCandidatesPanel({ candidates, loading }: { candidates: Candidate[]; loading: boolean }) {
  const [collapsed, setCollapsed] = useState(true);

  if (!loading && candidates.length === 0) return null;

  return (
    <section className="mb-5 rounded-md border border-line bg-white">
      <button
        type="button"
        className="focus-ring flex w-full flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-left"
        onClick={() => setCollapsed((value) => !value)}
        aria-expanded={!collapsed}
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          Recent scanned posts
        </span>
        <span className="text-xs text-neutral-500">
          {loading ? <InlineLoader label="Loading recent posts" /> : `Latest ${candidates.length}`}
        </span>
      </button>
      {!collapsed ? (
        <div className="divide-y divide-line border-t border-line">
          {loading ? (
            <div className="px-3 py-3">
              <InlineLoader label="Loading recent scanned posts" />
            </div>
          ) : candidates.map((candidate) => (
            <div key={candidate.id} className="grid gap-2 px-3 py-3 text-sm md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                  <span className="rounded bg-neutral-100 px-2 py-1">r/{candidate.subreddit}</span>
                  <span className={candidateStatusClass(candidate.status)}>{candidate.status}</span>
                  <span>score {candidate.raterScore ?? "-"}</span>
                  <span>fetched {formatDate(candidate.fetchedAt)}</span>
                </div>
                <div className="truncate font-medium text-ink">{candidate.title}</div>
                <div className="mt-1 text-xs text-neutral-500">posted {formatDate(candidate.createdUtc)}</div>
              </div>
              <a
                className={secondaryButtonClass}
                href={redditUrl(candidate.permalink)}
                target="_blank"
                rel="noreferrer"
                title="Open Reddit post"
              >
                <ExternalLink className="h-4 w-4" />
                Reddit
              </a>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function candidateStatusClass(status: string): string {
  const base = "rounded px-2 py-1 font-medium";
  if (status === "drafted") return `${base} bg-green-50 text-green-700`;
  if (status === "rated") return `${base} bg-amber-50 text-amber-700`;
  if (status === "new") return `${base} bg-blue-50 text-blue-700`;
  if (status === "rejected") return `${base} bg-red-50 text-red-700`;
  return `${base} bg-neutral-100 text-neutral-700`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function formatScannerReason(reason: string | undefined): string {
  if (reason === "scanner_paused") return "scanner is paused";
  if (reason === "scanner_already_running") return "another scanner run is already in progress";
  return reason ?? "unknown reason";
}
