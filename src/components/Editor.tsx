"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { useEditor, EditorContent, type Editor as TiptapEditor } from "@tiptap/react";
import { ArrowLeft, MessageSquare, Check, Loader2, Eye, AlertCircle } from "lucide-react";
import { buildCollabExtensions } from "@/lib/collab-extensions";
import { EMPTY_DOC } from "@/lib/tiptap";
import { apiFetch } from "@/lib/api";
import { caretColorFor } from "@/lib/ui";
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

const WS_URL = process.env.NEXT_PUBLIC_COLLAB_WS_URL || "ws://localhost:1234";

function isDoc(value: unknown): boolean {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === "doc";
}

export default function Editor({
  docId,
  initialTitle,
  initialContent,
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
  const userColor = caretColorFor(currentUser.id);

  const [title, setTitle] = useState(initialTitle);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [showComments, setShowComments] = useState(false);
  const [unresolved, setUnresolved] = useState(0);
  const [active, setActive] = useState<ActiveUser[]>([]);
  const [connected, setConnected] = useState(false);

  const titleRef = useRef(title);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  // One Yjs doc + WebSocket provider per document (room = docId).
  const ydoc = useMemo(() => new Y.Doc(), [docId]);
  const provider = useMemo(
    () => new WebsocketProvider(WS_URL, docId, ydoc, { connect: true }),
    [docId, ydoc],
  );

  const editor = useEditor(
    {
      extensions: buildCollabExtensions(ydoc, provider, {
        name: currentUser.name,
        color: userColor,
      }),
      editable,
      immediatelyRender: false,
      editorProps: { attributes: { class: "ProseMirror" } },
    },
    [ydoc, provider],
  );

  const save = useCallback(async () => {
    if (!editor) return;
    setSaveState("saving");
    try {
      await apiFetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleRef.current.trim() || "Untitled document",
          content: editor.getJSON(),
        }),
      });
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [editor, docId]);

  const scheduleSave = useCallback(() => {
    if (!editable) return;
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 1200);
  }, [editable, save]);

  // Connection status indicator.
  useEffect(() => {
    const onStatus = (e: { status: string }) => setConnected(e.status === "connected");
    const onSync = () => setConnected(provider.wsconnected);
    provider.on("status", onStatus);
    provider.on("sync", onSync);
    setConnected(provider.wsconnected);
    return () => {
      provider.off("status", onStatus);
      provider.off("sync", onSync);
    };
  }, [provider]);

  // Seed the shared doc from the DB the first time a room is opened (or after the
  // WS server restarts). Runs on first sync, or a fallback timeout if offline.
  useEffect(() => {
    if (!editor) return;
    let done = false;
    const seed = () => {
      if (done) return;
      done = true;
      const meta = ydoc.getMap("meta");
      if (editor.isEmpty && !meta.get("seeded")) {
        ydoc.transact(() => meta.set("seeded", true));
        if (isDoc(initialContent)) editor.commands.setContent(initialContent as object);
      }
      const t = meta.get("title");
      if (typeof t === "string") {
        setTitle(t);
        titleRef.current = t;
      } else {
        ydoc.transact(() => meta.set("title", titleRef.current));
      }
    };
    const onSync = (isSynced: boolean) => isSynced && seed();
    provider.on("sync", onSync);
    const fallback = setTimeout(seed, 1800);
    return () => {
      provider.off("sync", onSync);
      clearTimeout(fallback);
    };
  }, [editor, provider, ydoc, initialContent]);

  // Real-time title: shared via a Yjs map so renames sync live too.
  useEffect(() => {
    const meta = ydoc.getMap("meta");
    const obs = () => {
      const t = meta.get("title");
      if (typeof t === "string" && t !== titleRef.current) {
        setTitle(t);
        titleRef.current = t;
      }
    };
    meta.observe(obs);
    return () => meta.unobserve(obs);
  }, [ydoc]);

  // Presence avatars from Yjs awareness (set by CollaborationCaret).
  useEffect(() => {
    const aw = provider.awareness;
    const update = () => {
      const list: ActiveUser[] = [];
      aw.getStates().forEach((state, clientId) => {
        if (clientId === aw.clientID) return;
        const u = (state as { user?: { name: string; color: string } }).user;
        if (u?.name) list.push({ clientId, name: u.name, color: u.color });
      });
      setActive(list);
    };
    aw.on("change", update);
    update();
    return () => aw.off("change", update);
  }, [provider]);

  // Persist to the DB on local edits (the focused client owns the save).
  useEffect(() => {
    if (!editor) return;
    const handler = () => {
      if (editable && editor.isFocused) scheduleSave();
    };
    editor.on("update", handler);
    return () => {
      editor.off("update", handler);
    };
  }, [editor, editable, scheduleSave]);

  // Tear down the provider/doc on unmount.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      provider.destroy();
      ydoc.destroy();
    };
  }, [provider, ydoc]);

  useEffect(() => {
    apiFetch<{ comments: { resolved: boolean }[] }>(`/api/documents/${docId}/comments`)
      .then((d) => setUnresolved(d.comments.filter((c) => !c.resolved).length))
      .catch(() => {});
  }, [docId]);

  const handleRestored = useCallback(
    (content: unknown, restoredTitle: string) => {
      if (!editor) return;
      editor.commands.setContent((content as object) ?? EMPTY_DOC);
      setTitle(restoredTitle);
      titleRef.current = restoredTitle;
      ydoc.getMap("meta").set("title", restoredTitle);
      scheduleSave();
    },
    [editor, ydoc, scheduleSave],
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
              titleRef.current = e.target.value;
              ydoc.getMap("meta").set("title", e.target.value);
              scheduleSave();
            }}
            placeholder="Untitled document"
            className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 text-sm font-medium outline-none focus:bg-accent disabled:cursor-default"
          />

          <LiveBadge connected={connected} />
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

function LiveBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className="flex items-center gap-1 text-xs text-muted-foreground"
      title={connected ? "Real-time collaboration active" : "Offline — edits save and sync when reconnected"}
    >
      <span
        className={cn("h-2 w-2 rounded-full", connected ? "bg-emerald-500" : "bg-muted-foreground/40")}
      />
      {connected ? "Live" : "Offline"}
    </span>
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
