import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canComment, canManage } from "@/lib/access";
import { updateCommentSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string; commentId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id, commentId } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);
    if (!canComment(role)) return fail("You do not have permission to comment", 403);

    const { resolved } = updateCommentSchema.parse(await req.json());
    const result = await prisma.comment.updateMany({
      where: { id: commentId, documentId: id },
      data: { resolved },
    });
    if (result.count === 0) return fail("Comment not found", 404);

    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id, commentId } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);

    const comment = await prisma.comment.findFirst({ where: { id: commentId, documentId: id } });
    if (!comment) return fail("Comment not found", 404);
    if (comment.authorId !== user.id && !canManage(role)) {
      return fail("You can only delete your own comments", 403);
    }

    await prisma.comment.delete({ where: { id: commentId } });
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
