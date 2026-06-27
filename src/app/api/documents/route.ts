import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, handleError } from "@/lib/http";
import { createDocumentSchema } from "@/lib/validation";
import { EMPTY_DOC } from "@/lib/tiptap";

export async function GET() {
  try {
    const user = await requireUser();

    const [owned, sharedRows] = await Promise.all([
      prisma.document.findMany({
        where: { ownerId: user.id },
        orderBy: { updatedAt: "desc" },
        select: { id: true, title: true, updatedAt: true },
      }),
      prisma.documentShare.findMany({
        where: { userId: user.id },
        orderBy: { document: { updatedAt: "desc" } },
        select: {
          role: true,
          document: {
            select: {
              id: true,
              title: true,
              updatedAt: true,
              owner: { select: { name: true, email: true } },
            },
          },
        },
      }),
    ]);

    const shared = sharedRows.map((s) => ({
      id: s.document.id,
      title: s.document.title,
      updatedAt: s.document.updatedAt,
      role: s.role,
      owner: s.document.owner,
    }));

    return ok({ owned, shared });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const { title } = createDocumentSchema.parse(body);

    const doc = await prisma.document.create({
      data: {
        ownerId: user.id,
        ...(title ? { title } : {}),
        content: EMPTY_DOC as unknown as Prisma.InputJsonValue,
      },
      select: { id: true },
    });

    return ok({ id: doc.id }, 201);
  } catch (error) {
    return handleError(error);
  }
}
