"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardShell } from "../../components/DashboardShell";
import { Field, buttonClass, dangerButtonClass, inputClass, secondaryButtonClass } from "../../components/Field";
import { apiFetch } from "../../lib/api";
import type { Subreddit } from "../../lib/types";

export default function SubredditsPage() {
  const [rows, setRows] = useState<Subreddit[]>([]);
  const [newName, setNewName] = useState("");
  const [newInterval, setNewInterval] = useState(10);

  async function load() {
    setRows(await apiFetch<Subreddit[]>("/api/subreddits"));
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function add() {
    await apiFetch("/api/subreddits", {
      method: "POST",
      body: JSON.stringify({ name: newName, pollIntervalMin: newInterval, enabled: true })
    });
    setNewName("");
    await load();
  }

  async function patch(id: number, body: Partial<Subreddit>) {
    await apiFetch(`/api/subreddits/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    await load();
  }

  async function remove(id: number) {
    await apiFetch(`/api/subreddits/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <DashboardShell>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-ink">Subreddits</h1>
        <p className="text-sm text-neutral-600">r/n8n is seeded for testing. Add more here when ready.</p>
      </div>

      <section className="mb-5 rounded-lg border border-line bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_160px_auto] md:items-end">
          <Field label="Subreddit">
            <input className={inputClass} placeholder="n8n" value={newName} onChange={(event) => setNewName(event.target.value)} />
          </Field>
          <Field label="Poll minutes">
            <input
              className={inputClass}
              type="number"
              min={1}
              value={newInterval}
              onChange={(event) => setNewInterval(Number(event.target.value))}
            />
          </Field>
          <button className={buttonClass} onClick={add} disabled={!newName.trim()}>
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr>
              <th className="border-b border-line px-3 py-2">Subreddit</th>
              <th className="border-b border-line px-3 py-2">Enabled</th>
              <th className="border-b border-line px-3 py-2">Interval</th>
              <th className="border-b border-line px-3 py-2">Last polled</th>
              <th className="border-b border-line px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="align-middle">
                <td className="border-b border-line px-3 py-2 font-medium">r/{row.name}</td>
                <td className="border-b border-line px-3 py-2">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(event) => patch(row.id, { enabled: event.target.checked })}
                  />
                </td>
                <td className="border-b border-line px-3 py-2">
                  <input
                    className={`${inputClass} w-24`}
                    type="number"
                    min={1}
                    defaultValue={row.pollIntervalMin}
                    onBlur={(event) => patch(row.id, { pollIntervalMin: Number(event.target.value) })}
                  />
                </td>
                <td className="border-b border-line px-3 py-2 text-neutral-600">
                  {row.lastPolledAt ? new Date(row.lastPolledAt).toLocaleString() : "never"}
                </td>
                <td className="border-b border-line px-3 py-2">
                  <div className="flex gap-2">
                    <button className={secondaryButtonClass} onClick={() => patch(row.id, { enabled: !row.enabled })}>
                      <Save className="h-4 w-4" />
                      Toggle
                    </button>
                    <button className={dangerButtonClass} onClick={() => remove(row.id)}>
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
