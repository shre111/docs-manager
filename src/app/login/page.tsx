"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";

const SEEDED = [
  { email: "alice@ajaia.test", name: "Alice", note: "Owns the sample documents" },
  { email: "bob@ajaia.test", name: "Bob", note: "Editor on a shared document" },
  { email: "carol@ajaia.test", name: "Carol", note: "Viewer on a shared document" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function login(value: string) {
    const target = value.trim().toLowerCase();
    if (!target) return;
    setBusy(target);
    setError(null);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: target }),
      });
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not sign in");
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-slate-800">Ajaia Docs</h1>
        <p className="mt-2 text-sm text-slate-500">
          A lightweight collaborative document editor. Sign in with a demo account
          or any email — accounts are created on first sign-in.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Demo accounts
        </p>
        <div className="space-y-2">
          {SEEDED.map((u) => (
            <button
              key={u.email}
              onClick={() => login(u.email)}
              disabled={busy !== null}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left transition hover:border-blue-400 hover:bg-blue-50 disabled:opacity-50"
            >
              <span>
                <span className="block text-sm font-medium text-slate-800">{u.name}</span>
                <span className="block text-xs text-slate-500">{u.note}</span>
              </span>
              <span className="text-xs text-slate-400">{u.email}</span>
            </button>
          ))}
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          OR
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            login(email);
          }}
        >
          <label className="block text-sm font-medium text-slate-700">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy !== null}
            className="mt-3 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Continue"}
          </button>
        </form>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    </main>
  );
}
