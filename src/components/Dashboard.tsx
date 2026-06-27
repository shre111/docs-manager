"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, ApiError } from "@/lib/api";
import { SUPPORTED_IMPORT_LABEL } from "@/lib/constants";

type SessionUser = { id: string; email: string; name: string };
type OwnedDoc = { id: string; title: string; updatedAt: string };
type SharedDoc = OwnedDoc & { role: "VIEWER" | "EDITOR"; ownerName: string };

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function Dashboard({
  user,
  owned,
  shared,
}: {
  user: SessionUser;
  owned: OwnedDoc[];
  shared: SharedDoc[];
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createDocument() {
    setBusy(true);
    setError(null);
    try {
      const { id } = await apiFetch<{ id: string }>("/api/documents", { method: "POST" });
      router.push(`/documents/${id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create document");
      setBusy(false);
    }
  }

  async function importFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const { id } = await apiFetch<{ id: string }>("/api/documents/import", {
        method: "POST",
        body: form,
      });
      router.push(`/documents/${id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not import file");
      setBusy(false);
    }
  }

  async function deleteDocument(id: string, title: string) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await apiFetch(`/api/documents/${id}`, { method: "DELETE" });
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete document");
    }
  }

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <h1 className="text-lg font-semibold text-slate-800">Ajaia Docs</h1>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-500">
              {user.name} <span className="text-slate-400">({user.email})</span>
            </span>
            <button
              onClick={logout}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 transition hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button
            onClick={createDocument}
            disabled={busy}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            + New document
          </button>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={busy}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Import file
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".txt,.md,.markdown,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) importFile(file);
              e.target.value = "";
            }}
          />
          <span className="text-xs text-slate-400">Supported: {SUPPORTED_IMPORT_LABEL}</span>
        </div>

        {error && (
          <p className="mb-4 rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
        )}

        <Section title="My documents" empty="No documents yet. Create or import one to get started.">
          {owned.map((doc) => (
            <DocCard key={doc.id} href={`/documents/${doc.id}`} title={doc.title}>
              <span className="text-xs text-slate-400">Edited {relativeTime(doc.updatedAt)}</span>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  deleteDocument(doc.id, doc.title);
                }}
                className="text-xs text-slate-400 transition hover:text-red-600"
              >
                Delete
              </button>
            </DocCard>
          ))}
        </Section>

        <Section title="Shared with me" empty="Nothing shared with you yet.">
          {shared.map((doc) => (
            <DocCard key={doc.id} href={`/documents/${doc.id}`} title={doc.title}>
              <span className="text-xs text-slate-400">
                {doc.ownerName} · {relativeTime(doc.updatedAt)}
              </span>
              <RoleBadge role={doc.role} />
            </DocCard>
          ))}
        </Section>
      </main>
    </div>
  );
}

function Section({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode;
}) {
  const items = Array.isArray(children) ? children : [children];
  const isEmpty = items.flat().filter(Boolean).length === 0;
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </h2>
      {isEmpty ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">
          {empty}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
      )}
    </section>
  );
}

function DocCard({
  href,
  title,
  children,
}: {
  href: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex h-32 flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 transition hover:border-blue-400 hover:shadow-sm"
    >
      <span className="line-clamp-2 font-medium text-slate-800 group-hover:text-blue-700">
        {title}
      </span>
      <span className="flex items-center justify-between">{children}</span>
    </Link>
  );
}

function RoleBadge({ role }: { role: "VIEWER" | "EDITOR" }) {
  const isEditor = role === "EDITOR";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        isEditor ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      {isEditor ? "Editor" : "Viewer"}
    </span>
  );
}
