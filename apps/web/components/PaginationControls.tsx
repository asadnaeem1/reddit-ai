"use client";

import { secondaryButtonClass } from "./Field";
import type { PaginatedDraftRows } from "../lib/types";

export function PaginationControls({
  pagination,
  loading,
  label,
  onPrevious,
  onNext
}: {
  pagination: PaginatedDraftRows;
  loading: boolean;
  label: string;
  onPrevious: () => Promise<void>;
  onNext: () => Promise<void>;
}) {
  const firstItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const lastItem = Math.min(pagination.total, pagination.page * pagination.pageSize);

  return (
    <div className="mb-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-white px-3 py-2 text-sm text-neutral-700">
      <div>
        Showing {firstItem}-{lastItem} of {pagination.total} {label}
      </div>
      <div className="flex items-center gap-2">
        <button
          className={secondaryButtonClass}
          disabled={loading || !pagination.hasPreviousPage}
          onClick={() => void onPrevious()}
        >
          Previous
        </button>
        <span>
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <button
          className={secondaryButtonClass}
          disabled={loading || !pagination.hasNextPage}
          onClick={() => void onNext()}
        >
          Next
        </button>
      </div>
    </div>
  );
}
