"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, CheckCircle, FileText, Inbox, Loader2, LogOut, Power, ScrollText, Settings2, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { apiFetch } from "../lib/api";
import type { AppState, Personality, Subreddit } from "../lib/types";
import { InlineLoader } from "./Loading";

const navItems = [
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/approved", label: "Approved", icon: CheckCircle },
  { href: "/personalities", label: "Personalities", icon: Users },
  { href: "/prompts", label: "Prompts", icon: FileText },
  { href: "/subreddits", label: "Subreddits", icon: Settings2 },
  { href: "/audit", label: "Audit", icon: ScrollText }
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<AppState | null>(null);
  const [activeSubs, setActiveSubs] = useState<Subreddit[]>([]);
  const [activePersonality, setActivePersonality] = useState<Personality | null>(null);
  const [stateLoading, setStateLoading] = useState(true);
  const [subsLoading, setSubsLoading] = useState(true);
  const [personalityLoading, setPersonalityLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<AppState>("/api/state")
      .then(setState)
      .catch(() => undefined)
      .finally(() => setStateLoading(false));
    apiFetch<Subreddit[]>("/api/subreddits")
      .then((rows) => setActiveSubs(rows.filter((row) => row.enabled)))
      .catch(() => undefined)
      .finally(() => setSubsLoading(false));
    apiFetch<Personality[]>("/api/personalities")
      .then((rows) => setActivePersonality(rows.find((row) => row.isActive) ?? null))
      .catch(() => undefined)
      .finally(() => setPersonalityLoading(false));
  }, []);

  async function togglePause() {
    setBusy(true);
    try {
      const next = await apiFetch<AppState>(state?.scannerPaused ? "/api/state/resume" : "/api/state/pause", {
        method: "POST"
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
          <div>
            <div className="text-sm uppercase tracking-[0.12em] text-neutral-500">Phase 1</div>
            <div className="text-xl font-semibold text-ink">Reddit Karma Bot</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              className={`focus-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium ${
                state?.scannerPaused
                  ? "border-rust bg-rust text-white"
                  : "border-moss bg-moss text-white"
              }`}
              onClick={togglePause}
              disabled={busy || !state}
              title={state?.scannerPaused ? "Resume scanner" : "Pause scanner"}
            >
              {busy || stateLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
              {stateLoading ? "Loading" : state?.scannerPaused ? "Paused" : "Live"}
            </button>
            <button
              className="focus-ring inline-flex items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-sm font-medium text-ink"
              onClick={logout}
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-5 py-5 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:block lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`focus-ring mb-2 inline-flex min-w-max items-center gap-2 rounded-md px-3 py-2 text-sm font-medium lg:flex ${
                  active ? "bg-ink text-white" : "border border-line bg-white text-ink hover:border-neutral-400"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          <div className="mt-4 hidden rounded-md border border-line bg-white p-3 text-sm text-neutral-600 lg:block">
            <div className="mb-2 flex items-center gap-2 font-medium text-ink">
              <Activity className="h-4 w-4" />
              Target
            </div>
            <div className="space-y-1">
              {subsLoading ? (
                <InlineLoader label="Loading targets" />
              ) : activeSubs.length > 0 ? (
                activeSubs.map((sub) => <div key={sub.id}>r/{sub.name}</div>)
              ) : (
                <div>No active subreddits</div>
              )}
            </div>
          </div>
          <div className="mt-3 hidden rounded-md border border-line bg-white p-3 text-sm text-neutral-600 lg:block">
            <div className="mb-2 flex items-center gap-2 font-medium text-ink">
              <Users className="h-4 w-4" />
              Active persona
            </div>
            {personalityLoading ? (
              <InlineLoader label="Loading persona" />
            ) : activePersonality ? (
              <div>
                <div className="font-medium text-ink">{activePersonality.name}</div>
                <div className="mt-1 line-clamp-3">{activePersonality.voice}</div>
              </div>
            ) : (
              <div>No active persona</div>
            )}
          </div>
        </nav>
        <main>{children}</main>
      </div>
    </div>
  );
}
