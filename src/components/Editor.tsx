"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useEditor, EditorContent, type Editor as TiptapEditor } from "@tiptap/react";
import { editorExtensions, EMPTY_DOC } from "@/lib/tiptap";
import { apiFetch } from "@/lib/api";
import ShareDialog, { type Collaborator } from "@/components/ShareDialog";

type AccessRole = "owner" | "editor" | "viewer";
type SaveState = "idle" | "saving" | "saved" | "error";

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
}: {
  docId: string;
  initialTitle: string;
  initialContent: unknown;
  role: AccessRole;
  ownerName: string;
  collaborators: Collaborator[];
}) {
  const editable = role === "owner" || role === "editor";
  const [title, setTitle] = useState(initialTitle);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [shareOpen, setShareOpen] = useState(false);

  const titleRef = useRef(title);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
        await apiFetch(`/api/documents/${docId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: titleRef.current.trim() || "Untitled document", content: ed.getJSON() }),
        });
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    },
    [docId],
  );

  const scheduleSave = useCallback(() => {
    if (!editor || !editable) return;
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(editor), 800);
  }, [editor, editable, save]);

  useEffect(() => {
    if (!editor) return;
    const handler = () => scheduleSave();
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

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-6 py-3">
          <Link href="/" className="text-sm text-slate-500 transition hover:text-slate-800">
            ← Docs
          </Link>
          <input
            value={title}
            disabled={!editable}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave();
            }}
            className="min-w-0 flex-1 rounded px-2 py-1 text-base font-medium text-slate-800 focus:bg-slate-50 focus:outline-none disabled:bg-transparent"
          />
          <SaveStatus state={saveState} editable={editable} />
          {role === "owner" && (
            <button
              onClick={() => setShareOpen(true)}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Share
            </button>
          )}
        </div>
        {editable && editor && <Toolbar editor={editor} />}
        {!editable && (
          <div className="bg-amber-50 px-6 py-1.5 text-center text-xs text-amber-700">
            View-only — shared by {ownerName}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="rounded-lg border border-slate-200 bg-white px-10 py-12 shadow-sm">
          <EditorContent editor={editor} />
        </div>
      </main>

      {shareOpen && (
        <ShareDialog
          docId={docId}
          initialCollaborators={collaborators}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}

function SaveStatus({ state, editable }: { state: SaveState; editable: boolean }) {
  if (!editable) return null;
  const label =
    state === "saving"
      ? "Saving…"
      : state === "saved"
        ? "All changes saved"
        : state === "error"
          ? "Save failed — retrying on next edit"
          : "";
  const color = state === "error" ? "text-red-600" : "text-slate-400";
  return <span className={`whitespace-nowrap text-xs ${color}`}>{label}</span>;
}

function Toolbar({ editor }: { editor: TiptapEditor }) {
  const Btn = ({
    onClick,
    active,
    label,
    title,
  }: {
    onClick: () => void;
    active?: boolean;
    label: string;
    title: string;
  }) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`min-w-8 rounded px-2 py-1 text-sm transition hover:bg-slate-100 ${
        active ? "bg-slate-200 text-slate-900" : "text-slate-600"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-1 px-6 pb-2">
      <Btn title="Bold" label="B" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} />
      <Btn title="Italic" label="I" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <Btn title="Underline" label="U" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <Btn title="Heading 1" label="H1" active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
      <Btn title="Heading 2" label="H2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
      <Btn title="Body text" label="P" active={editor.isActive("paragraph")} onClick={() => editor.chain().focus().setParagraph().run()} />
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <Btn title="Bulleted list" label="• List" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      <Btn title="Numbered list" label="1. List" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
    </div>
  );
}
