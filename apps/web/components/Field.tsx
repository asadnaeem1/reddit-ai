import type { ReactNode } from "react";

export function Field({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-neutral-700">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "focus-ring w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink shadow-sm";

export const textareaClass =
  "focus-ring w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink shadow-sm";

export const buttonClass =
  "focus-ring inline-flex items-center justify-center gap-2 rounded-md border border-ink bg-ink px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButtonClass =
  "focus-ring inline-flex items-center justify-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-50";

export const dangerButtonClass =
  "focus-ring inline-flex items-center justify-center gap-2 rounded-md border border-rust bg-rust px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
