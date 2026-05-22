"use client";

import { Check, ChevronDown, ChevronUp, ExternalLink, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { redditUrl } from "../lib/api";
import type { Draft, DraftRow } from "../lib/types";
import { buttonClass, dangerButtonClass, secondaryButtonClass, textareaClass } from "./Field";

export function DraftCard({
  row,
  readOnly = false,
  onSave,
  onApprove,
  onDiscard,
  onRegenerate
}: {
  row: DraftRow;
  readOnly?: boolean;
  onSave?: (editedDraft: string) => Promise<void>;
  onApprove?: (editedDraft: string) => Promise<void>;
  onDiscard?: () => Promise<void>;
  onRegenerate?: () => Promise<void>;
}) {
  const initialText = row.draft.editedDraft ?? row.draft.humanizedDraft;
  const [showRaw, setShowRaw] = useState(false);
  const [showPost, setShowPost] = useState(false);
  const [text, setText] = useState(initialText);
  const [busyAction, setBusyAction] = useState<"save" | "approve" | "regenerate" | "discard" | null>(null);
  const postText = row.candidate.body.trim() || "Link or title-only post.";
  const finalText = row.draft.editedDraft ?? row.draft.humanizedDraft;
  const busy = busyAction !== null;

  useEffect(() => {
    setText(initialText);
  }, [initialText]);

  async function withBusy(action: NonNullable<typeof busyAction>, fn: () => Promise<void>) {
    setBusyAction(action);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <article className="rounded-lg border border-line bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
            <span className="rounded bg-neutral-100 px-2 py-1">r/{row.candidate.subreddit}</span>
            <span>score {row.candidate.raterScore ?? "-"}</span>
            <span>{row.candidate.raterIntent ?? "unrated"}</span>
            <span>variant {row.draft.variantIndex}</span>
          </div>
          <button
            type="button"
            className="focus-ring group w-full rounded-sm text-left"
            onClick={() => setShowPost((value) => !value)}
            aria-expanded={showPost}
            title={showPost ? "Hide full Reddit post" : "Show full Reddit post"}
          >
            <span className="flex items-start gap-2">
              <span className="text-lg font-semibold text-ink group-hover:underline">{row.candidate.title}</span>
              {showPost ? (
                <ChevronUp className="mt-1 h-4 w-4 flex-none text-neutral-500" />
              ) : (
                <ChevronDown className="mt-1 h-4 w-4 flex-none text-neutral-500" />
              )}
            </span>
          </button>
        </div>
        <a
          className={secondaryButtonClass}
          href={redditUrl(row.candidate.permalink)}
          target="_blank"
          rel="noreferrer"
          title="Open Reddit post"
        >
          <ExternalLink className="h-4 w-4" />
          Reddit
        </a>
      </div>

      <div className="mb-3 grid gap-2 rounded-md border border-line bg-neutral-50 px-3 py-2 text-sm text-neutral-700 md:grid-cols-3">
        <div>
          <span className="font-medium text-ink">Persona:</span> {row.personality.name} #{row.personality.id}
        </div>
        <div>
          <span className="font-medium text-ink">Posted:</span> {formatDate(row.candidate.createdUtc)}
        </div>
        <div>
          <span className="font-medium text-ink">Generated:</span> {formatDate(row.draft.createdAt)}
        </div>
      </div>

      {showPost ? (
        <div className="mb-3 whitespace-pre-wrap rounded-md border border-line bg-neutral-50 p-3 text-sm text-neutral-700">
          {postText}
        </div>
      ) : (
        <p className="mb-3 line-clamp-3 text-sm text-neutral-700">{postText}</p>
      )}

      {row.candidate.raterReason ? (
        <div className="mb-4 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
          {row.candidate.raterReason}
        </div>
      ) : null}

      {readOnly ? (
        <>
          <div className="mb-2 text-sm font-medium">Approved reply</div>
          <pre className="mb-4 whitespace-pre-wrap rounded-md border border-line bg-neutral-50 p-3 text-sm">
            {finalText}
          </pre>
        </>
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium">{showRaw ? "Raw draft" : "Humanized / editable"}</span>
            <button className={secondaryButtonClass} onClick={() => setShowRaw((value) => !value)}>
              {showRaw ? "Show humanized" : "Show raw"}
            </button>
          </div>

          {showRaw ? (
            <pre className="mb-4 whitespace-pre-wrap rounded-md border border-line bg-neutral-50 p-3 text-sm">
              {row.draft.rawDraft}
            </pre>
          ) : (
            <textarea
              className={`${textareaClass} mb-4 min-h-36`}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </>
      )}

      {!readOnly ? (
        <div className="flex flex-wrap gap-2">
          {onSave ? (
            <button className={secondaryButtonClass} disabled={busy || showRaw} onClick={() => withBusy("save", () => onSave(text))}>
              {busyAction === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {busyAction === "save" ? "Saving" : "Save edit"}
            </button>
          ) : null}
          {onApprove ? (
            <button className={buttonClass} disabled={busy || showRaw} onClick={() => withBusy("approve", () => onApprove(text))}>
              {busyAction === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {busyAction === "approve" ? "Approving" : "Mark approved"}
            </button>
          ) : null}
          {onRegenerate ? (
            <button className={secondaryButtonClass} disabled={busy} onClick={() => withBusy("regenerate", onRegenerate)}>
              {busyAction === "regenerate" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              {busyAction === "regenerate" ? "Regenerating" : "Regenerate"}
            </button>
          ) : null}
          {onDiscard ? (
            <button className={dangerButtonClass} disabled={busy} onClick={() => withBusy("discard", onDiscard)}>
              {busyAction === "discard" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {busyAction === "discard" ? "Discarding" : "Discard"}
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}
