"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { Collaborator } from "@/components/ShareDialog";

// The editor creates a Yjs WebSocket provider, which must run only in the browser.
const Editor = dynamic(() => import("@/components/Editor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen items-center justify-center text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  ),
});

type AccessRole = "owner" | "editor" | "commenter" | "viewer";

export default function EditorLoader(props: {
  docId: string;
  initialTitle: string;
  initialContent: unknown;
  initialUpdatedAt: string;
  role: AccessRole;
  ownerName: string;
  collaborators: Collaborator[];
  currentUser: { id: string; name: string };
}) {
  return <Editor {...props} />;
}
