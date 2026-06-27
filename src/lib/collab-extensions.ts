import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type { Extensions } from "@tiptap/core";
import type * as Y from "yjs";
import type { WebsocketProvider } from "y-websocket";

export function buildCollabExtensions(
  ydoc: Y.Doc,
  provider: WebsocketProvider,
  user: { name: string; color: string },
): Extensions {
  return [
    // Yjs owns history, so disable StarterKit's undo/redo to avoid conflicts.
    StarterKit.configure({ heading: { levels: [1, 2, 3] }, undoRedo: false }),
    Placeholder.configure({ placeholder: "Start writing, or paste your content here…" }),
    Collaboration.configure({ document: ydoc }),
    CollaborationCaret.configure({ provider, user }),
  ];
}
