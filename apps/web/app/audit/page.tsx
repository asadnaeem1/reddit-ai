"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardShell } from "../../components/DashboardShell";
import { secondaryButtonClass } from "../../components/Field";
import { TableLoader } from "../../components/Loading";
import { apiFetch } from "../../lib/api";
import type { ActionLog, LlmCall } from "../../lib/types";

export default function AuditPage() {
  const [actions, setActions] = useState<ActionLog[]>([]);
  const [llmCalls, setLlmCalls] = useState<LlmCall[]>([]);
  const [tab, setTab] = useState<"actions" | "llm">("actions");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [nextActions, nextLlmCalls] = await Promise.all([
        apiFetch<ActionLog[]>("/api/audit/actions"),
        apiFetch<LlmCall[]>("/api/audit/llm-calls")
      ]);
      setActions(nextActions);
      setLlmCalls(nextLlmCalls);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  return (
    <DashboardShell>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Audit Log</h1>
          <p className="text-sm text-neutral-600">Dashboard actions and LLM calls are retained for review.</p>
        </div>
        <button className={secondaryButtonClass} onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing" : "Refresh"}
        </button>
      </div>

      <div className="mb-4 flex gap-2">
        <button className={tab === "actions" ? secondaryButtonClass.replace("bg-white", "bg-ink text-white") : secondaryButtonClass} onClick={() => setTab("actions")}>
          Actions
        </button>
        <button className={tab === "llm" ? secondaryButtonClass.replace("bg-white", "bg-ink text-white") : secondaryButtonClass} onClick={() => setTab("llm")}>
          LLM calls
        </button>
      </div>

      {loading ? (
        <TableLoader columns={tab === "actions" ? 4 : 5} label={tab === "actions" ? "Loading actions" : "Loading LLM calls"} />
      ) : tab === "actions" ? (
        <ActionTable rows={actions} />
      ) : (
        <LlmTable rows={llmCalls} />
      )}
    </DashboardShell>
  );
}

function ActionTable({ rows }: { rows: ActionLog[] }) {
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-neutral-50 text-left">
          <tr>
            <th className="border-b border-line px-3 py-2">Time</th>
            <th className="border-b border-line px-3 py-2">Action</th>
            <th className="border-b border-line px-3 py-2">Target</th>
            <th className="border-b border-line px-3 py-2">Payload</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="border-b border-line px-3 py-2 text-neutral-600">{new Date(row.createdAt).toLocaleString()}</td>
              <td className="border-b border-line px-3 py-2 font-medium">{row.action}</td>
              <td className="border-b border-line px-3 py-2">{row.targetTable} #{row.targetId ?? "-"}</td>
              <td className="border-b border-line px-3 py-2">
                <code className="text-xs">{JSON.stringify(row.payload)}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function LlmTable({ rows }: { rows: LlmCall[] }) {
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-neutral-50 text-left">
          <tr>
            <th className="border-b border-line px-3 py-2">Time</th>
            <th className="border-b border-line px-3 py-2">Kind</th>
            <th className="border-b border-line px-3 py-2">Model</th>
            <th className="border-b border-line px-3 py-2">Duration</th>
            <th className="border-b border-line px-3 py-2">Output</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="align-top">
              <td className="border-b border-line px-3 py-2 text-neutral-600">{new Date(row.createdAt).toLocaleString()}</td>
              <td className="border-b border-line px-3 py-2 font-medium">{row.kind}</td>
              <td className="border-b border-line px-3 py-2">{row.model}</td>
              <td className="border-b border-line px-3 py-2">{row.durationMs}ms</td>
              <td className="border-b border-line px-3 py-2">
                <pre className="max-w-xl whitespace-pre-wrap text-xs">{row.outputExcerpt}</pre>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
