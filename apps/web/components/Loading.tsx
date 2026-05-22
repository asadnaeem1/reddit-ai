"use client";

import { Loader2 } from "lucide-react";

export function InlineLoader({ label = "Loading" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-neutral-500">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </span>
  );
}

export function PanelLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="rounded-md border border-line bg-white p-5">
      <InlineLoader label={label} />
    </div>
  );
}

export function CardListLoader({ count = 3, label = "Loading" }: { count?: number; label?: string }) {
  return (
    <div className="space-y-2" aria-label={label}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-md border border-line bg-white p-3">
          <div className="h-4 w-2/3 animate-pulse rounded bg-neutral-200" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-neutral-100" />
        </div>
      ))}
    </div>
  );
}

export function TableLoader({ columns, rows = 5, label = "Loading" }: { columns: number; rows?: number; label?: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-white shadow-sm" aria-label={label}>
      <div className="border-b border-line bg-neutral-50 px-3 py-2">
        <InlineLoader label={label} />
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="grid gap-3 px-3 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, columnIndex) => (
              <div key={columnIndex} className="h-3 animate-pulse rounded bg-neutral-100" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
