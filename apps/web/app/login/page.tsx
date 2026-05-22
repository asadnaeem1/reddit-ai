"use client";

import { Loader2, LogIn } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { apiFetch } from "../../lib/api";
import { buttonClass, inputClass } from "../../components/Field";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      router.push("/inbox");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5">
      <form className="w-full max-w-sm rounded-lg border border-line bg-white p-6 shadow-sm" onSubmit={submit}>
        <div className="mb-5">
          <div className="text-sm uppercase tracking-[0.12em] text-neutral-500">Single admin</div>
          <h1 className="mt-1 text-2xl font-semibold text-ink">Reddit Karma Bot</h1>
        </div>
        <label className="mb-4 block">
          <span className="mb-1 block text-sm font-medium">Username</span>
          <input className={inputClass} value={username} onChange={(event) => setUsername(event.target.value)} />
        </label>
        <label className="mb-4 block">
          <span className="mb-1 block text-sm font-medium">Password</span>
          <input
            className={inputClass}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
        <button className={`${buttonClass} w-full`} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {busy ? "Logging in" : "Login"}
        </button>
      </form>
    </main>
  );
}
