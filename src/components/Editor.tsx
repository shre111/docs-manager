"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useEditor, EditorContent, type Editor as TiptapEditor } from "@tiptap/react";
import { ArrowLeft, MessageSquare, Check, Loader2, Eye, AlertCircle } from "lucide-react";
import { editorExtensions, EMPTY_DOC } from "@/lib/tiptap";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ModeToggle } from "@/components/mode-toggle";
import { Toolbar } from "@/components/editor/Toolbar";
import { PresenceAvatars, type ActiveUser } from "@/components/editor/PresenceAvatars";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { VersionHistoryDialog } from "@/components/editor/VersionHistoryDialog";
import { CommentsPanel } from "@/components/editor/CommentsPanel";
import { ShareDialog, type Collaborator } from "@/components/ShareDialog";

type AccessRole = "owner" | "editor" | "commenter" | "viewer";
type SaveState = "idle" | "saving" | "saved" | "error";

function isDoc(value: unknown): boolean {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === "doc";
}

export default function Editor({
  docId,
  initialTitle,
  initialContent,
  initialUpdatedAt,
  role,
  ownerName,
  collaborators,
  currentUser,
}: {
  docId: string;
  initialTitle: string;
  initialContent: unknown;
  initialUpdatedAt: string;
  role: AccessRole;
  ownerName: string;
  collaborators: Collaborator[];
  currentUser: { id: string; name: string };
}) {
  const editable = role === "owner" || role === "editor";
  const canComment = role !== "viewer";

  const [title, setTitle] = useState(initialTitle);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [showComments, setShowComments] = useState(false);
  const [unresolved, setUnresolved] = useState(0);
  const [active, setActive] = useState<ActiveUser[]>([]);

  const titleRef = useRef(title);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypedRef = useRef(0);
  const seenUpdatedAtRef = useRef(initialUpdatedAt);
  const applyingRemoteRef = useRef(false);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  const editor = useEditor({
    extensions: editorExtensions,
    content: isDoc(initialContent) ? (initialContent as object) : EMPTY_DOC,
    editable,
    immediatelyRender: false,
    editorProps: { attributes: { class: "ProseMirror" } },
  });

  const save = useCallback(
    async (ed: TiptapEditor) => {
      setSaveState("saving");
      try {
        const res = await apiFetch<{ updatedAt: string }>(`/api/documents/${docId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: titleRef.current.trim() || "Untitled document",
            content: ed.getJSON(),
          }),
        });
        seenUpdatedAtRef.current = res.updatedAt;
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    },
    [docId],
  );

  const scheduleSave = useCallback(() => {
    if (!editor || !editable) return;
    lastTypedRef.current = Date.now();
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(editor), 800);
  }, [editor, editable, save]);

  useEffect(() => {
    if (!editor) return;
    const handler = () => {
      if (applyingRemoteRef.current) return;
      scheduleSave();
    };
    editor.on("update", handler);
    return () => {
      editor.off("update", handler);
    };
  }, [editor, scheduleSave]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    apiFetch<{ comments: { resolved: boolean }[] }>(`/api/documents/${docId}/comments`)
      .then((d) => setUnresolved(d.comments.filter((c) => !c.resolved).length))
      .catch(() => {});
  }, [docId]);

  useEffect(() => {
    if (!editor) return;
    let stopped = false;

    async function beat() {
      try {
        const editing = editable && Date.now() - lastTypedRef.current < 4000;
        const res = await apiFetch<{ updatedAt: string; active: ActiveUser[] }>(
          `/api/documents/${docId}/presence`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ editing }),
          },
        );
        if (stopped) return;
        setActive(res.active);

        // Live sync: pull the latest content when a collaborator has changed it,
        // but only while this user is idle so we never overwrite mid-edit.
        const isIdle = Date.now() - lastTypedRef.current > 2500;
        if (res.updatedAt > seenUpdatedAtRef.current && isIdle && editor) {
          const { document } = await apiFetch<{
            document: { content: unknown; title: string; updatedAt: string };
          }>(`/api/documents/${docId}`);
          if (stopped) return;

          applyingRemoteRef.current = true;
          editor.commands.setContent((document.content as object) ?? EMPTY_DOC, {
            emitUpdate: false,
          });
          applyingRemoteRef.current = false;

          if (document.title !== titleRef.current) {
            setTitle(document.title);
            titleRef.current = document.title;
          }
          seenUpdatedAtRef.current = document.updatedAt;
          toast.info("Synced changes from a collaborator");
        }
      } catch {
        /* transient network/heartbeat error: ignore */
      }
    }

    beat();
    const iv = setInterval(beat, 3000);
    return () => {
      stopped = true;
      clearInterval(iv);
    };
  }, [editor, docId, editable]);

  const handleRestored = useCallback(
    (content: unknown, restoredTitle: string) => {
      if (!editor) return;
      editor.commands.setContent((content as object) ?? EMPTY_DOC);
      setTitle(restoredTitle);
      titleRef.current = restoredTitle;
      save(editor);
    },
    [editor, save],
  );

  return (
    <div className="flex h-screen flex-col">
      <header className="z-10 border-b bg-background/80 backdrop-blur">
        <div className="flex items-center gap-1.5 px-3 py-2">
          <Link
            href="/"
            aria-label="Back to documents"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <input
            value={title}
            disabled={!editable}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave();
            }}
            placeholder="Untitled document"
            className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 text-sm font-medium outline-none focus:bg-accent disabled:cursor-default"
          />

          <PresenceAvatars active={active} />
          <SaveStatus state={saveState} editable={editable} />

          <Separator orientation="vertical" className="mx-1 !h-5" />

          <Button
            variant="ghost"
            size="icon"
            aria-label="Comments"
            onClick={() => setShowComments((v) => !v)}
            className={cn("relative", showComments && "bg-accent")}
          >
            <MessageSquare className="h-4 w-4" />
            {unresolved > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                {unresolved}
              </span>
            )}
          </Button>

          <VersionHistoryDialog docId={docId} canEdit={editable} onRestored={handleRestored} />
          <ExportMenu docId={docId} />
          {role === "owner" && <ShareDialog docId={docId} initialCollaborators={collaborators} />}
          <ModeToggle />
        </div>

        {editable ? (
          <div className="px-3 pb-2">{editor && <Toolbar editor={editor} />}</div>
        ) : (
          <div className="flex items-center justify-center gap-2 border-t bg-muted/50 py-1.5 text-xs text-muted-foreground">
            <Eye className="h-3.5 w-3.5" />
            {role === "commenter"
              ? `Comment-only access — shared by ${ownerName}`
              : `View-only access — shared by ${ownerName}`}
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex-1 overflow-auto">
          <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
            <div className="rounded-xl border bg-card px-6 py-10 shadow-sm sm:px-12">
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>

        {showComments && (
          <CommentsPanel
            docId={docId}
            canComment={canComment}
            isOwner={role === "owner"}
            currentUserId={currentUser.id}
            onClose={() => setShowComments(false)}
            onCountChange={setUnresolved}
          />
        )}
      </div>
    </div>
  );
}

function SaveStatus({ state, editable }: { state: SaveState; editable: boolean }) {
  if (!editable) return null;
  if (state === "saving")
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Saving…
      </span>
    );
  if (state === "saved")
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Check className="h-3 w-3" /> Saved
      </span>
    );
  if (state === "error")
    return (
      <span className="text-destructive flex items-center gap-1 text-xs">
        <AlertCircle className="h-3 w-3" /> Save failed
      </span>
    );
  return null;
}
