import { prisma } from "@/lib/prisma";

export type ShareRole = "VIEWER" | "COMMENTER" | "EDITOR";
export type AccessRole = "owner" | "editor" | "commenter" | "viewer";

export type AccessInput = {
  ownerId: string;
  shares: { userId: string; role: ShareRole }[];
};

const SHARE_TO_ACCESS: Record<ShareRole, AccessRole> = {
  EDITOR: "editor",
  COMMENTER: "commenter",
  VIEWER: "viewer",
};

export function resolveRole(userId: string, doc: AccessInput): AccessRole | null {
  if (doc.ownerId === userId) return "owner";
  const share = doc.shares.find((s) => s.userId === userId);
  if (!share) return null;
  return SHARE_TO_ACCESS[share.role];
}

export const canEdit = (role: AccessRole | null): boolean =>
  role === "owner" || role === "editor";

export const canComment = (role: AccessRole | null): boolean =>
  role === "owner" || role === "editor" || role === "commenter";

export const canManage = (role: AccessRole | null): boolean => role === "owner";

export async function getDocumentAccess(userId: string, documentId: string) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      shares: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!document) return { role: null as AccessRole | null, document: null };

  const role = resolveRole(userId, {
    ownerId: document.ownerId,
    shares: document.shares.map((s) => ({ userId: s.userId, role: s.role })),
  });

  return { role, document };
}
