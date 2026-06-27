import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess } from "@/lib/access";

type Ctx = { params: Promise<{ id: string }> };

const ACTIVE_WINDOW_MS = 15_000;

export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role, document } = await getDocumentAccess(user.id, id);
    if (!role || !document) return fail("Document not found", 404);

    const editing = (await req.json().catch(() => ({}))).editing === true;

    await prisma.presence.upsert({
      where: { documentId_userId: { documentId: id, userId: user.id } },
      update: { editing, lastSeenAt: new Date() },
      create: { documentId: id, userId: user.id, editing },
    });

    const since = new Date(Date.now() - ACTIVE_WINDOW_MS);
    const active = await prisma.presence.findMany({
      where: { documentId: id, lastSeenAt: { gte: since } },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { lastSeenAt: "asc" },
    });

    return ok({
      updatedAt: document.updatedAt.toISOString(),
      active: active.map((p) => ({
        userId: p.user.id,
        name: p.user.name,
        editing: p.editing,
        isSelf: p.user.id === user.id,
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}
