import { notFound, redirect } from "next/navigation";
import { generateHTML } from "@tiptap/html/server";
import { getCurrentUser } from "@/lib/auth";
import { getDocumentAccess } from "@/lib/access";
import { editorExtensions, EMPTY_DOC } from "@/lib/tiptap";
import AutoPrint from "@/components/AutoPrint";

function isDoc(value: unknown): boolean {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === "doc";
}

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const { role, document } = await getDocumentAccess(user.id, id);
  if (!role || !document) notFound();

  const html = generateHTML(
    (isDoc(document.content) ? document.content : EMPTY_DOC) as object,
    editorExtensions,
  );

  return (
    <div className="print-page mx-auto max-w-3xl bg-white px-12 py-10 text-slate-900">
      <AutoPrint />
      <h1 className="mb-6 text-3xl font-bold">{document.title}</h1>
      <article className="ProseMirror" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
