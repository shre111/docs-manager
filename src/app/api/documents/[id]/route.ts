import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canEdit, canManage } from "@/lib/access";
import { updateDocumentSchema } from "@/lib/validation";
import { maybeSnapshot } from "@/lib/versions";

type Ctx = { params: Promise<{ id: string }> };

function isProseMirrorDoc(value: unknown): value is Prisma.InputJsonValue {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { type?: unknown }).type === "doc"
  );
}

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role, document } = await getDocumentAccess(user.id, id);
    if (!role || !document) return fail("Document not found", 404);

    return ok({
      document: {
        id: document.id,
        title: document.title,
        content: document.content,
        updatedAt: document.updatedAt,
      },
      role,
      owner: document.owner,
      collaborators: document.shares.map((s) => ({
        userId: s.userId,
        name: s.user.name,
        email: s.user.email,
        role: s.role,
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);
    if (!canEdit(role)) return fail("You have view-only access to this document", 403);

    const { title, content } = updateDocumentSchema.parse(await req.json());
    if (content !== undefined && !isProseMirrorDoc(content)) {
      return fail("Invalid document content", 400);
    }

    if (content !== undefined) {
      await maybeSnapshot(id, user.id);
    }

    const updated = await prisma.document.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(content !== undefined ? { content: content as Prisma.InputJsonValue } : {}),
      },
      select: { id: true, title: true, updatedAt: true },
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);
    if (!canManage(role)) return fail("Only the owner can delete this document", 403);

    await prisma.document.delete({ where: { id } });
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
