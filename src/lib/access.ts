import { prisma } from "@/lib/prisma";

export type AccessRole = "owner" | "editor" | "viewer";

export type AccessInput = {
  ownerId: string;
  shares: { userId: string; role: "VIEWER" | "EDITOR" }[];
};

export function resolveRole(userId: string, doc: AccessInput): AccessRole | null {
  if (doc.ownerId === userId) return "owner";
  const share = doc.shares.find((s) => s.userId === userId);
  if (!share) return null;
  return share.role === "EDITOR" ? "editor" : "viewer";
}

export const canEdit = (role: AccessRole | null): boolean =>
  role === "owner" || role === "editor";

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
