"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ArrowRight } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { initials, colorFor } from "@/lib/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ModeToggle } from "@/components/mode-toggle";

const SEEDED = [
  { email: "alice@ajaia.test", name: "Alice", note: "Owns the sample documents" },
  { email: "bob@ajaia.test", name: "Bob", note: "Editor on a shared document" },
  { email: "carol@ajaia.test", name: "Carol", note: "Commenter on a shared document" },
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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,theme(colors.primary/8%),transparent)]" />
      <div className="absolute top-4 right-4">
        <ModeToggle />
      </div>

      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Ajaia Docs</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A collaborative document editor. Sign in with a demo account or any email.
          </p>
        </div>

        <Card className="p-6">
          <p className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Demo accounts
          </p>
          <div className="space-y-2">
            {SEEDED.map((u) => (
              <button
                key={u.email}
                onClick={() => login(u.email)}
                disabled={busy !== null}
                className="group flex w-full items-center gap-3 rounded-lg border p-3 text-left transition hover:border-primary/40 hover:bg-accent disabled:opacity-50"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${colorFor(u.email)}`}
                >
                  {initials(u.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{u.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{u.note}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
              </button>
            ))}
          </div>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="bg-border h-px flex-1" />
            OR
            <span className="bg-border h-px flex-1" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              login(email);
            }}
            className="space-y-3"
          >
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="submit" className="w-full" disabled={busy !== null}>
              {busy ? "Signing in…" : "Continue"}
            </Button>
          </form>

          {error && <p className="text-destructive mt-3 text-sm">{error}</p>}
        </Card>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Passwordless demo auth — an account is created on first sign-in.
        </p>
      </div>
    </main>
  );
}
