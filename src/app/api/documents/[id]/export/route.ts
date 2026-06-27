import { requireUser } from "@/lib/auth";
import { fail, handleError } from "@/lib/http";
import { getDocumentAccess } from "@/lib/access";
import { docToMarkdown } from "@/lib/markdown";

type Ctx = { params: Promise<{ id: string }> };

function safeFilename(title: string): string {
  const base = title.replace(/[^a-z0-9-_ ]/gi, "").trim().replace(/\s+/g, "-") || "document";
  return base.slice(0, 80);
}

export async function GET(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { role, document } = await getDocumentAccess(user.id, id);
    if (!role || !document) return fail("Document not found", 404);

    const format = new URL(req.url).searchParams.get("format") ?? "md";
    if (format !== "md") return fail("Unsupported export format", 400);

    const markdown = `# ${document.title}\n\n${docToMarkdown(document.content)}`;

    return new Response(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilename(document.title)}.md"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
