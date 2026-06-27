import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDocumentAccess } from "@/lib/access";
import Editor from "@/components/EditorLoader";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const { role, document } = await getDocumentAccess(user.id, id);
  if (!role || !document) notFound();

  return (
    <Editor
      docId={document.id}
      initialTitle={document.title}
      initialContent={document.content}
      initialUpdatedAt={document.updatedAt.toISOString()}
      role={role}
      ownerName={document.owner.name}
      currentUser={{ id: user.id, name: user.name }}
      collaborators={document.shares.map((s) => ({
        userId: s.userId,
        name: s.user.name,
        email: s.user.email,
        role: s.role,
      }))}
    />
  );
}
