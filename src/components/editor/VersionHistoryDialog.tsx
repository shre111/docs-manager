"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { History, RotateCcw, Save } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { relativeTime } from "@/lib/ui";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Version = {
  id: string;
  title: string;
  label: string | null;
  createdAt: string;
  createdBy: { name: string };
};

export function VersionHistoryDialog({
  docId,
  canEdit,
  onRestored,
}: {
  docId: string;
  canEdit: boolean;
  onRestored: (content: unknown, title: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    apiFetch<{ versions: Version[] }>(`/api/documents/${docId}/versions`)
      .then((d) => setVersions(d.versions))
      .catch((e) => toast.error(e instanceof ApiError ? e.message : "Could not load history"))
      .finally(() => setLoading(false));
  }, [open, docId]);

  async function saveSnapshot() {
    setWorking(true);
    try {
      await apiFetch(`/api/documents/${docId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "Manual save" }),
      });
      const d = await apiFetch<{ versions: Version[] }>(`/api/documents/${docId}/versions`);
      setVersions(d.versions);
      toast.success("Version saved");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not save version");
    } finally {
      setWorking(false);
    }
  }

  async function restore(id: string) {
    setWorking(true);
    try {
      const { document } = await apiFetch<{ document: { content: unknown; title: string } }>(
        `/api/documents/${docId}/versions/${id}/restore`,
        { method: "POST" },
      );
      onRestored(document.content, document.title);
      toast.success("Version restored");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not restore version");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon" aria-label="Version history" />}>
        <History className="h-4 w-4" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Version history</DialogTitle>
          <DialogDescription>
            Snapshots are captured automatically as the document changes.
          </DialogDescription>
        </DialogHeader>

        {canEdit && (
          <Button variant="outline" size="sm" onClick={saveSnapshot} disabled={working} className="w-fit">
            <Save className="h-4 w-4" /> Save current as version
          </Button>
        )}

        <ScrollArea className="-mr-2 max-h-80 pr-2">
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : versions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No versions yet.</p>
          ) : (
            <ul className="divide-y">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{v.label ?? "Autosave"}</p>
                    <p className="text-xs text-muted-foreground">
                      {v.createdBy.name} · {relativeTime(v.createdAt)}
                    </p>
                  </div>
                  {canEdit && (
                    <Button variant="ghost" size="sm" disabled={working} onClick={() => restore(v.id)}>
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
