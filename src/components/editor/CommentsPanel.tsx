"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X, Check, Trash2, MessageSquare } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { initials, colorFor, relativeTime } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";

type Comment = {
  id: string;
  body: string;
  quote: string | null;
  resolved: boolean;
  createdAt: string;
  authorId: string;
  authorName: string;
};

export function CommentsPanel({
  docId,
  canComment,
  isOwner,
  currentUserId,
  onClose,
  onCountChange,
}: {
  docId: string;
  canComment: boolean;
  isOwner: boolean;
  currentUserId: string;
  onClose: () => void;
  onCountChange: (unresolved: number) => void;
}) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  function report(list: Comment[]) {
    onCountChange(list.filter((c) => !c.resolved).length);
  }

  useEffect(() => {
    apiFetch<{ comments: Comment[] }>(`/api/documents/${docId}/comments`)
      .then((d) => {
        setComments(d.comments);
        report(d.comments);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      const { comment } = await apiFetch<{ comment: Comment }>(`/api/documents/${docId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const next = [...comments, comment];
      setComments(next);
      report(next);
      setBody("");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not add comment");
    } finally {
      setBusy(false);
    }
  }

  async function toggleResolved(c: Comment) {
    const next = comments.map((x) => (x.id === c.id ? { ...x, resolved: !c.resolved } : x));
    setComments(next);
    report(next);
    try {
      await apiFetch(`/api/documents/${docId}/comments/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolved: !c.resolved }),
      });
    } catch (e) {
      setComments(comments);
      report(comments);
      toast.error(e instanceof ApiError ? e.message : "Could not update comment");
    }
  }

  async function remove(id: string) {
    const prev = comments;
    const next = comments.filter((x) => x.id !== id);
    setComments(next);
    report(next);
    try {
      await apiFetch(`/api/documents/${docId}/comments/${id}`, { method: "DELETE" });
    } catch (e) {
      setComments(prev);
      report(prev);
      toast.error(e instanceof ApiError ? e.message : "Could not delete comment");
    }
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l bg-card">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <MessageSquare className="h-4 w-4" /> Comments
        </h2>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close comments">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-3 p-4">
          {comments.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No comments yet.
            </p>
          )}
          {comments.map((c) => {
            const canDelete = c.authorId === currentUserId || isOwner;
            return (
              <div
                key={c.id}
                className={cn(
                  "rounded-lg border p-3 text-sm",
                  c.resolved && "opacity-60",
                )}
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white",
                      colorFor(c.authorId),
                    )}
                  >
                    {initials(c.authorName)}
                  </span>
                  <span className="font-medium">{c.authorName}</span>
                  <span className="text-xs text-muted-foreground">{relativeTime(c.createdAt)}</span>
                </div>
                {c.quote && (
                  <p className="mb-1.5 border-l-2 border-amber-500/50 pl-2 text-xs text-muted-foreground italic">
                    “{c.quote}”
                  </p>
                )}
                <p className="whitespace-pre-wrap">{c.body}</p>
                <div className="mt-2 flex items-center gap-1">
                  {canComment && (
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => toggleResolved(c)}>
                      <Check className="h-3.5 w-3.5" /> {c.resolved ? "Reopen" : "Resolve"}
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => remove(c.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>

      {canComment ? (
        <form onSubmit={add} className="border-t p-3">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a comment…"
            rows={3}
            className="resize-none"
          />
          <Button type="submit" size="sm" className="mt-2 w-full" disabled={busy || !body.trim()}>
            Comment
          </Button>
        </form>
      ) : (
        <p className="border-t p-3 text-center text-xs text-muted-foreground">
          You have view-only access.
        </p>
      )}
    </aside>
  );
}
