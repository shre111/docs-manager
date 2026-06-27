import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canEdit } from "@/lib/access";
import { maybeSnapshot } from "@/lib/versions";
import { createVersionSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);

    const versions = await prisma.documentVersion.findMany({
      where: { documentId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        label: true,
        createdAt: true,
        createdBy: { select: { name: true } },
      },
    });

    return ok({ versions });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);
    if (!canEdit(role)) return fail("You do not have edit access", 403);

    const { label } = createVersionSchema.parse(await req.json().catch(() => ({})));
    const version = await maybeSnapshot(id, user.id, true, label ?? "Manual save");
    return ok({ version }, 201);
  } catch (error) {
    return handleError(error);
  }
}
