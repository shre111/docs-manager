import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import { getDocumentAccess, canComment } from "@/lib/access";
import { createCommentSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

function serialize(c: {
  id: string;
  body: string;
  quote: string | null;
  resolved: boolean;
  createdAt: Date;
  authorId: string;
  author: { name: string };
}) {
  return {
    id: c.id,
    body: c.body,
    quote: c.quote,
    resolved: c.resolved,
    createdAt: c.createdAt.toISOString(),
    authorId: c.authorId,
    authorName: c.author.name,
  };
}

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role } = await getDocumentAccess(user.id, id);
    if (!role) return fail("Document not found", 404);

    const comments = await prisma.comment.findMany({
      where: { documentId: id },
      orderBy: { createdAt: "asc" },
      include: { author: { select: { name: true } } },
    });

    return ok({ comments: comments.map(serialize) });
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
    if (!canComment(role)) return fail("You do not have permission to comment", 403);

    const { body, quote } = createCommentSchema.parse(await req.json());
    const comment = await prisma.comment.create({
      data: { documentId: id, authorId: user.id, body, quote },
      include: { author: { select: { name: true } } },
    });

    return ok({ comment: serialize(comment) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
