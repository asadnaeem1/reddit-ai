"use client";

import { Loader2, RotateCcw, Save } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardShell } from "../../components/DashboardShell";
import { Field, buttonClass, inputClass, secondaryButtonClass, textareaClass } from "../../components/Field";
import { CardListLoader, InlineLoader, PanelLoader } from "../../components/Loading";
import { apiFetch } from "../../lib/api";
import type { Prompt, PromptVersion } from "../../lib/types";

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [selected, setSelected] = useState<Prompt | null>(null);
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await apiFetch<Prompt[]>("/api/prompts");
      setPrompts(data);
      const current = selected ? data.find((prompt) => prompt.id === selected.id) ?? data[0] : data[0];
      if (current) {
        await selectPrompt(current);
      } else {
        setSelected(null);
        setVersions([]);
      }
    } finally {
      setLoading(false);
    }
  }

  async function selectPrompt(prompt: Prompt) {
    setSelected(prompt);
    setName(prompt.name);
    setContent(prompt.content);
    setVersionsLoading(true);
    try {
      setVersions(await apiFetch<PromptVersion[]>(`/api/prompts/${prompt.id}/versions`));
    } finally {
      setVersionsLoading(false);
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function save() {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await apiFetch<Prompt>(`/api/prompts/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, content, isActive: true })
      });
      setSelected(updated);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function rollback(versionId: number) {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await apiFetch<Prompt>(`/api/prompts/${selected.id}/rollback/${versionId}`, { method: "POST" });
      setSelected(updated);
      setName(updated.name);
      setContent(updated.content);
      await selectPrompt(updated);
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardShell>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-ink">Prompts</h1>
        <p className="text-sm text-neutral-600">Task prompts are versioned on every save.</p>
      </div>
      {loading && prompts.length > 0 ? (
        <div className="mb-4">
          <InlineLoader label="Refreshing prompts" />
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[260px_1fr]">
        <section className="space-y-2">
          {loading && prompts.length === 0 ? (
            <CardListLoader label="Loading prompts" />
          ) : (
            prompts.map((prompt) => (
              <button
                key={prompt.id}
                className={`focus-ring w-full rounded-md border px-3 py-3 text-left ${
                  selected?.id === prompt.id ? "border-ink bg-white" : "border-line bg-white"
                }`}
                onClick={() => selectPrompt(prompt)}
                disabled={busy || versionsLoading}
              >
                <div className="font-medium capitalize">{prompt.kind}</div>
                <div className="text-sm text-neutral-600">{prompt.name}</div>
              </button>
            ))
          )}
        </section>

        {loading && !selected ? (
          <PanelLoader label="Loading prompt editor" />
        ) : selected ? (
          <section className="rounded-lg border border-line bg-white p-4 shadow-sm">
            <div className="mb-4 grid gap-4 md:grid-cols-[1fr_160px]">
              <Field label="Prompt name">
                <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field label="Kind">
                <input className={inputClass} value={selected.kind} disabled />
              </Field>
            </div>
            <Field label="Content">
              <textarea className={`${textareaClass} min-h-[420px] font-mono`} value={content} onChange={(event) => setContent(event.target.value)} />
            </Field>
            <div className="mt-4">
              <button className={buttonClass} onClick={save} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {busy ? "Saving" : "Save active version"}
              </button>
            </div>

            <div className="mt-6">
              <h2 className="mb-2 text-lg font-semibold">Versions</h2>
              <div className="space-y-2">
                {versionsLoading ? (
                  <InlineLoader label="Loading versions" />
                ) : versions.map((version) => (
                  <div key={version.id} className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-sm">
                    <div>
                      <span className="font-medium">#{version.id}</span>{" "}
                      <span className="text-neutral-600">{new Date(version.createdAt).toLocaleString()}</span>
                    </div>
                    <button className={secondaryButtonClass} onClick={() => rollback(version.id)} disabled={busy}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                      Roll back
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </DashboardShell>
  );
}
