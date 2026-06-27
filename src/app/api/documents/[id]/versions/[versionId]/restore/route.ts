import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canEdit } from "@/lib/access";
import { maybeSnapshot } from "@/lib/versions";

type Ctx = { params: Promise<{ id: string; versionId: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id, versionId } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);
    if (!canEdit(role)) return fail("You do not have edit access", 403);

    const version = await prisma.documentVersion.findFirst({
      where: { id: versionId, documentId: id },
    });
    if (!version) return fail("Version not found", 404);

    await maybeSnapshot(id, user.id, true, "Before restore");

    const updated = await prisma.document.update({
      where: { id },
      data: {
        title: version.title,
        content: version.content as Prisma.InputJsonValue,
      },
      select: { id: true, title: true, content: true, updatedAt: true },
    });

    return ok({ document: updated });
  } catch (error) {
    return handleError(error);
  }
}
