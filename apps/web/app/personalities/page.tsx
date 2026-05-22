"use client";

import { CheckCircle2, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardShell } from "../../components/DashboardShell";
import { Field, buttonClass, dangerButtonClass, inputClass, secondaryButtonClass, textareaClass } from "../../components/Field";
import { CardListLoader, InlineLoader, PanelLoader } from "../../components/Loading";
import { apiFetch } from "../../lib/api";
import type { Personality } from "../../lib/types";

const emptyPersonality: Partial<Personality> = {
  name: "",
  handleVibe: "",
  backstory: "",
  voice: "",
  defaultSubs: ["n8n"],
  neverSays: "",
  signatureMove: "",
  casualness: 3,
  sentenceLength: "mixed",
  allowedSlang: "tbh, imo, fwiw",
  systemPrompt: ""
};

export default function PersonalitiesPage() {
  const [rows, setRows] = useState<Personality[]>([]);
  const [selected, setSelected] = useState<Partial<Personality>>(emptyPersonality);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await apiFetch<Personality[]>("/api/personalities");
      setRows(data);
      setSelected((current) => (current.id ? data.find((row) => row.id === current.id) ?? data[0] ?? emptyPersonality : data[0] ?? emptyPersonality));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function save() {
    setBusy(true);
    try {
      const body = { ...selected, defaultSubs: selected.defaultSubs ?? [] };
      if (selected.id) {
        await apiFetch(`/api/personalities/${selected.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await apiFetch("/api/personalities", { method: "POST", body: JSON.stringify(body) });
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function activate(id: number) {
    setBusy(true);
    try {
      await apiFetch(`/api/personalities/${id}/activate`, { method: "POST" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    try {
      await apiFetch(`/api/personalities/${id}`, { method: "DELETE" });
      setSelected(emptyPersonality);
      await load();
    } finally {
      setBusy(false);
    }
  }

  function update<K extends keyof Personality>(key: K, value: Personality[K]) {
    setSelected((current) => ({ ...current, [key]: value }));
  }

  return (
    <DashboardShell>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Personalities</h1>
          <p className="text-sm text-neutral-600">One active persona is used by the rater and drafter.</p>
        </div>
        <button className={secondaryButtonClass} onClick={() => setSelected(emptyPersonality)}>
          <Plus className="h-4 w-4" />
          New
        </button>
      </div>
      {loading && rows.length > 0 ? (
        <div className="mb-4">
          <InlineLoader label="Refreshing personalities" />
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[300px_1fr]">
        <section className="space-y-2">
          {loading && rows.length === 0 ? (
            <CardListLoader label="Loading personalities" />
          ) : (
            rows.map((row) => (
              <button
                key={row.id}
                className={`focus-ring w-full rounded-md border px-3 py-3 text-left ${
                  selected.id === row.id ? "border-ink bg-white" : "border-line bg-white"
                }`}
                onClick={() => setSelected(row)}
                disabled={busy}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{row.name}</span>
                  {row.isActive ? <CheckCircle2 className="h-4 w-4 text-moss" /> : null}
                </div>
                <div className="mt-1 text-sm text-neutral-600">{row.defaultSubs.map((sub) => `r/${sub}`).join(", ")}</div>
              </button>
            ))
          )}
        </section>

        {loading && rows.length === 0 ? <PanelLoader label="Loading personality editor" /> : <section className="rounded-lg border border-line bg-white p-4 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">
              <input className={inputClass} value={selected.name ?? ""} onChange={(event) => update("name", event.target.value)} />
            </Field>
            <Field label="Default subs">
              <input
                className={inputClass}
                value={(selected.defaultSubs ?? []).join(", ")}
                onChange={(event) =>
                  update(
                    "defaultSubs",
                    event.target.value
                      .split(",")
                      .map((sub) => sub.trim())
                      .filter(Boolean)
                  )
                }
              />
            </Field>
            <Field label="Handle vibe">
              <input className={inputClass} value={selected.handleVibe ?? ""} onChange={(event) => update("handleVibe", event.target.value)} />
            </Field>
            <Field label="Casualness">
              <input
                className={inputClass}
                type="number"
                min={1}
                max={5}
                value={selected.casualness ?? 3}
                onChange={(event) => update("casualness", Number(event.target.value))}
              />
            </Field>
            <Field label="Backstory">
              <textarea className={`${textareaClass} min-h-24`} value={selected.backstory ?? ""} onChange={(event) => update("backstory", event.target.value)} />
            </Field>
            <Field label="Voice">
              <textarea className={`${textareaClass} min-h-24`} value={selected.voice ?? ""} onChange={(event) => update("voice", event.target.value)} />
            </Field>
            <Field label="Never says">
              <textarea className={`${textareaClass} min-h-24`} value={selected.neverSays ?? ""} onChange={(event) => update("neverSays", event.target.value)} />
            </Field>
            <Field label="Signature move">
              <textarea className={`${textareaClass} min-h-24`} value={selected.signatureMove ?? ""} onChange={(event) => update("signatureMove", event.target.value)} />
            </Field>
            <Field label="Sentence length">
              <input className={inputClass} value={selected.sentenceLength ?? ""} onChange={(event) => update("sentenceLength", event.target.value)} />
            </Field>
            <Field label="Allowed slang">
              <input className={inputClass} value={selected.allowedSlang ?? ""} onChange={(event) => update("allowedSlang", event.target.value)} />
            </Field>
          </div>

          <div className="mt-4">
            <Field label="Personality prompt">
              <textarea className={`${textareaClass} min-h-44`} value={selected.systemPrompt ?? ""} onChange={(event) => update("systemPrompt", event.target.value)} />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button className={buttonClass} onClick={save} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {busy ? "Saving" : "Save"}
            </button>
            {selected.id ? (
              <>
                <button className={secondaryButtonClass} onClick={() => activate(selected.id as number)} disabled={busy}>
                  <CheckCircle2 className="h-4 w-4" />
                  Set active
                </button>
                <button className={dangerButtonClass} onClick={() => remove(selected.id as number)} disabled={busy}>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </>
            ) : null}
          </div>
        </section>}
      </div>
    </DashboardShell>
  );
}
