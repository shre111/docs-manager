import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canManage } from "@/lib/access";
import { shareSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role, document } = await getDocumentAccess(user.id, id);
    if (!role || !document) return fail("Document not found", 404);

    return ok({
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

export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role, document } = await getDocumentAccess(user.id, id);
    if (!role || !document) return fail("Document not found", 404);
    if (!canManage(role)) return fail("Only the owner can manage sharing", 403);

    const { email, role: shareRole } = shareSchema.parse(await req.json());

    const target = await prisma.user.findUnique({ where: { email } });
    if (!target) {
      return fail("No account uses that email yet. Ask them to sign in once first.", 404);
    }
    if (target.id === document.ownerId) {
      return fail("You already own this document", 400);
    }

    const share = await prisma.documentShare.upsert({
      where: { documentId_userId: { documentId: id, userId: target.id } },
      update: { role: shareRole },
      create: { documentId: id, userId: target.id, role: shareRole },
    });

    return ok({
      collaborator: { userId: target.id, name: target.name, email: target.email, role: share.role },
    });
  } catch (error) {
    return handleError(error);
  }
}
