"use client";

import { useState } from "react";
import { toast } from "sonner";
import { UserPlus, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { initials, colorFor } from "@/lib/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type Collaborator = {
  userId: string;
  name: string;
  email: string;
  role: "VIEWER" | "COMMENTER" | "EDITOR";
};

const ROLE_LABEL = { EDITOR: "Editor", COMMENTER: "Commenter", VIEWER: "Viewer" } as const;

export function ShareDialog({
  docId,
  initialCollaborators,
}: {
  docId: string;
  initialCollaborators: Collaborator[];
}) {
  const [collaborators, setCollaborators] = useState<Collaborator[]>(initialCollaborators);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Collaborator["role"]>("EDITOR");
  const [busy, setBusy] = useState(false);

  async function addShare(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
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
      toast.success(`Shared with ${collaborator.name}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not share");
    } finally {
      setBusy(false);
    }
  }

  async function removeShare(userId: string) {
    const prev = collaborators;
    setCollaborators((c) => c.filter((x) => x.userId !== userId));
    try {
      await apiFetch(`/api/documents/${docId}/shares/${userId}`, { method: "DELETE" });
    } catch (e) {
      setCollaborators(prev);
      toast.error(e instanceof ApiError ? e.message : "Could not remove access");
    }
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button size="sm" />}>
        <UserPlus className="h-4 w-4" /> Share
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share document</DialogTitle>
          <DialogDescription>
            Invite people by email. Editors can edit, commenters can comment, viewers are read-only.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={addShare} className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@example.com"
            className="flex-1"
          />
          <Select value={role} onValueChange={(v) => setRole(v as Collaborator["role"])}>
            <SelectTrigger className="sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="EDITOR">Editor</SelectItem>
              <SelectItem value="COMMENTER">Commenter</SelectItem>
              <SelectItem value="VIEWER">Viewer</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" disabled={busy}>
            Share
          </Button>
        </form>

        <div className="mt-2">
          <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            People with access
          </p>
          {collaborators.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not shared with anyone yet.</p>
          ) : (
            <ul className="space-y-2">
              {collaborators.map((c) => (
                <li key={c.userId} className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white ${colorFor(c.userId)}`}
                  >
                    {initials(c.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{c.email}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{ROLE_LABEL[c.role]}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => removeShare(c.userId)}
                    aria-label={`Remove ${c.name}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
