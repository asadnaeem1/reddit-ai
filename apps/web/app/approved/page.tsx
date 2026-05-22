"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardShell } from "../../components/DashboardShell";
import { DraftCard } from "../../components/DraftCard";
import { secondaryButtonClass } from "../../components/Field";
import { PanelLoader } from "../../components/Loading";
import { PaginationControls } from "../../components/PaginationControls";
import { apiFetch } from "../../lib/api";
import type { DraftRow, PaginatedDraftRows } from "../../lib/types";

const PAGE_SIZE = 10;

export default function ApprovedPage() {
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginatedDraftRows | null>(null);

  async function load(targetPage = page) {
    setLoading(true);
    try {
      const response = await apiFetch<PaginatedDraftRows>(
        `/api/drafts?status=approved&page=${targetPage}&pageSize=${PAGE_SIZE}`
      );
      setRows(response.items);
      setPagination(response);
      setPage(response.page);
    } finally {
      setLoading(false);
    }
  }

  async function refreshFeed() {
    setRefreshing(true);
    try {
      await load(page);
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  return (
    <DashboardShell>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Approved Posts</h1>
          <p className="text-sm text-neutral-600">Replies marked approved from the draft inbox.</p>
        </div>
        <button className={secondaryButtonClass} onClick={refreshFeed} disabled={refreshing || loading} title="Refresh approved posts">
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading ? <PanelLoader label="Loading approved posts" /> : null}
      {!loading && rows.length === 0 ? (
        <div className="rounded-md border border-line bg-white p-8 text-center text-neutral-600">
          No approved posts yet.
        </div>
      ) : null}

      {pagination ? (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          label="approved drafts"
          onPrevious={() => load(page - 1)}
          onNext={() => load(page + 1)}
        />
      ) : null}

      <div className="space-y-4">
        {rows.map((row) => (
          <DraftCard key={row.draft.id} row={row} readOnly />
        ))}
      </div>

      {pagination && rows.length > 0 ? (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          label="approved drafts"
          onPrevious={() => load(page - 1)}
          onNext={() => load(page + 1)}
        />
      ) : null}
    </DashboardShell>
  );
}
