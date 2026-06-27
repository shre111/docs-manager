import { prisma } from "@/lib/prisma";

const SNAPSHOT_THROTTLE_MS = 30_000;

export async function maybeSnapshot(documentId: string, userId: string, force = false, label?: string) {
  const last = await prisma.documentVersion.findFirst({
    where: { documentId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  if (!force && last && Date.now() - last.createdAt.getTime() < SNAPSHOT_THROTTLE_MS) {
    return null;
  }

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { title: true, content: true },
  });
  if (!doc) return null;

  return prisma.documentVersion.create({
    data: {
      documentId,
      title: doc.title,
      content: doc.content ?? {},
      label,
      createdById: userId,
    },
  });
}
