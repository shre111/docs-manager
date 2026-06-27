import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canManage } from "@/lib/access";

type Ctx = { params: Promise<{ id: string; userId: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id, userId } = await params;
    const { role, document } = await getDocumentAccess(user.id, id);
    if (!role || !document) return fail("Document not found", 404);
    if (!canManage(role)) return fail("Only the owner can manage sharing", 403);

    await prisma.documentShare.deleteMany({ where: { documentId: id, userId } });
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
