"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

export type Collaborator = {
  userId: string;
  name: string;
  email: string;
  role: "VIEWER" | "EDITOR";
};

export default function ShareDialog({
  docId,
  initialCollaborators,
  onClose,
}: {
  docId: string;
  initialCollaborators: Collaborator[];
  onClose: () => void;
}) {
  const [collaborators, setCollaborators] = useState<Collaborator[]>(initialCollaborators);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"VIEWER" | "EDITOR">("EDITOR");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function addShare(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { collaborator } = await apiFetch<{ collaborator: Collaborator }>(
        `/api/documents/${docId}/shares`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, role }),
        },
      );
      setCollaborators((prev) => [
        ...prev.filter((c) => c.userId !== collaborator.userId),
        collaborator,
      ]);
      setEmail("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not share");
    } finally {
      setBusy(false);
    }
  }

  async function removeShare(userId: string) {
    try {
      await apiFetch(`/api/documents/${docId}/shares/${userId}`, { method: "DELETE" });
      setCollaborators((prev) => prev.filter((c) => c.userId !== userId));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not remove access");
    }
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-slate-900/40 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-800">Share document</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            ✕
          </button>
        </div>

        <form onSubmit={addShare} className="flex gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@example.com"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "VIEWER" | "EDITOR")}
            className="rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            Share
          </button>
        </form>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            People with access
          </p>
          {collaborators.length === 0 ? (
            <p className="text-sm text-slate-400">Not shared with anyone yet.</p>
          ) : (
            <ul className="space-y-2">
              {collaborators.map((c) => (
                <li key={c.userId} className="flex items-center justify-between">
                  <span>
                    <span className="block text-sm text-slate-800">{c.name}</span>
                    <span className="block text-xs text-slate-500">{c.email}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-xs text-slate-500">
                      {c.role === "EDITOR" ? "Editor" : "Viewer"}
                    </span>
                    <button
                      onClick={() => removeShare(c.userId)}
                      className="text-xs text-slate-400 transition hover:text-red-600"
                    >
                      Remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
