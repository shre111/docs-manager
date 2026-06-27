"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { FileText, Plus, Upload, MoreVertical, Trash2, FileUp, Users } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { initials, colorFor, relativeTime } from "@/lib/ui";
import { SUPPORTED_IMPORT_LABEL } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ModeToggle } from "@/components/mode-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type SessionUser = { id: string; email: string; name: string };
type OwnedDoc = { id: string; title: string; updatedAt: string };
type SharedDoc = OwnedDoc & { role: "VIEWER" | "COMMENTER" | "EDITOR"; ownerName: string };

const ROLE_STYLE: Record<string, string> = {
  EDITOR: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  COMMENTER: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  VIEWER: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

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

  async function createDocument() {
    setBusy(true);
    try {
      const { id } = await apiFetch<{ id: string }>("/api/documents", { method: "POST" });
      router.push(`/documents/${id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not create document");
      setBusy(false);
    }
  }

  async function importFile(file: File) {
    setBusy(true);
    const loading = toast.loading(`Importing ${file.name}…`);
    try {
      const form = new FormData();
      form.append("file", file);
      const { id } = await apiFetch<{ id: string }>("/api/documents/import", {
        method: "POST",
        body: form,
      });
      toast.dismiss(loading);
      router.push(`/documents/${id}`);
    } catch (e) {
      toast.dismiss(loading);
      toast.error(e instanceof ApiError ? e.message : "Could not import file");
      setBusy(false);
    }
  }

  async function deleteDocument(id: string, title: string) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await apiFetch(`/api/documents/${id}`, { method: "DELETE" });
      toast.success("Document deleted");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not delete document");
    }
  }

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FileText className="h-4 w-4" />
            </div>
            <span className="font-semibold">Ajaia Docs</span>
          </div>
          <div className="flex items-center gap-1">
            <ModeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white ${colorFor(user.email)}`}
                  />
                }
              >
                {initials(user.name)}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <div className="font-medium">{user.name}</div>
                    <div className="text-xs font-normal text-muted-foreground">{user.email}</div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Create, import, and collaborate on documents.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={createDocument} disabled={busy}>
              <Plus className="h-4 w-4" /> New document
            </Button>
            <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={busy}>
              <Upload className="h-4 w-4" /> Import
            </Button>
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
          </div>
        </div>

        <Section
          title="My documents"
          icon={<FileText className="h-4 w-4" />}
          empty="No documents yet. Create a new one or import a file to get started."
          emptyIcon={<FileUp className="h-8 w-8" />}
        >
          {owned.map((doc) => (
            <DocCard key={doc.id} id={doc.id} title={doc.title} meta={`Edited ${relativeTime(doc.updatedAt)}`}>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      onClick={(e) => e.preventDefault()}
                      className="rounded-md p-1.5 text-muted-foreground opacity-0 transition hover:bg-accent group-hover:opacity-100"
                    />
                  }
                >
                  <MoreVertical className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={(e) => {
                      e.preventDefault();
                      deleteDocument(doc.id, doc.title);
                    }}
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </DocCard>
          ))}
        </Section>

        <Section
          title="Shared with me"
          icon={<Users className="h-4 w-4" />}
          empty="Nothing has been shared with you yet."
          emptyIcon={<Users className="h-8 w-8" />}
        >
          {shared.map((doc) => (
            <DocCard
              key={doc.id}
              id={doc.id}
              title={doc.title}
              meta={`${doc.ownerName} · ${relativeTime(doc.updatedAt)}`}
            >
              <Badge variant="outline" className={ROLE_STYLE[doc.role]}>
                {doc.role === "EDITOR" ? "Editor" : doc.role === "COMMENTER" ? "Commenter" : "Viewer"}
              </Badge>
            </DocCard>
          ))}
        </Section>
      </main>
    </div>
  );
}

function Section({
  title,
  icon,
  empty,
  emptyIcon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  empty: string;
  emptyIcon: React.ReactNode;
  children: React.ReactNode;
}) {
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <section className="mb-10">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        {icon} {title}
      </h2>
      {items.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 border-dashed py-10 text-center text-muted-foreground">
          {emptyIcon}
          <p className="max-w-xs text-sm">{empty}</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
      )}
    </section>
  );
}

function DocCard({
  id,
  title,
  meta,
  children,
}: {
  id: string;
  title: string;
  meta: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={`/documents/${id}`} className="group">
      <Card className="flex h-36 flex-col justify-between p-4 transition hover:border-primary/40 hover:shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FileText className="h-4 w-4" />
          </div>
          {children}
        </div>
        <div>
          <p className="line-clamp-2 font-medium group-hover:text-primary">{title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{meta}</p>
        </div>
      </Card>
    </Link>
  );
}
