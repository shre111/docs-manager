import { PrismaClient, type Prisma } from "@prisma/client";

const prisma = new PrismaClient();

const welcomeDoc: Prisma.InputJsonValue = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "This is a " },
        { type: "text", marks: [{ type: "bold" }], text: "collaborative" },
        { type: "text", text: " document editor. Try " },
        { type: "text", marks: [{ type: "italic" }], text: "italics" },
        { type: "text", text: " and " },
        { type: "text", marks: [{ type: "underline" }], text: "underline" },
        { type: "text", text: " from the toolbar." },
      ],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "What you can do" }] },
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Create, rename, and edit documents" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Import .txt, .md, and .docx files" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Share with viewer or editor access" }] }] },
      ],
    },
  ],
};

const sharedDoc: Prisma.InputJsonValue = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Shared with the team. Editors can change this, commenters can leave feedback, and viewers are read-only." }] },
    {
      type: "orderedList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Define goals" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Assign owners" }] }] },
      ],
    },
  ],
};

async function main() {
  const [alice, bob, carol] = await Promise.all([
    prisma.user.upsert({ where: { email: "alice@ajaia.test" }, update: {}, create: { email: "alice@ajaia.test", name: "Alice" } }),
    prisma.user.upsert({ where: { email: "bob@ajaia.test" }, update: {}, create: { email: "bob@ajaia.test", name: "Bob" } }),
    prisma.user.upsert({ where: { email: "carol@ajaia.test" }, update: {}, create: { email: "carol@ajaia.test", name: "Carol" } }),
  ]);

  const aliceDocs = await prisma.document.count({ where: { ownerId: alice.id } });
  if (aliceDocs > 0) {
    console.log("Seed users ready; sample documents already exist. Skipping document creation.");
    return;
  }

  await prisma.document.create({
    data: { title: "Welcome to Ajaia Docs", content: welcomeDoc, ownerId: alice.id },
  });

  const planning = await prisma.document.create({
    data: {
      title: "Q3 Planning Notes",
      content: sharedDoc,
      ownerId: alice.id,
      shares: {
        create: [
          { userId: bob.id, role: "EDITOR" },
          { userId: carol.id, role: "COMMENTER" },
        ],
      },
    },
  });

  await prisma.documentVersion.create({
    data: {
      documentId: planning.id,
      title: planning.title,
      content: sharedDoc,
      label: "Initial draft",
      createdById: alice.id,
    },
  });

  await prisma.comment.createMany({
    data: [
      { documentId: planning.id, authorId: carol.id, body: "Should we add a timeline here?", quote: "Define goals" },
      { documentId: planning.id, authorId: bob.id, body: "I'll own the assignments section.", resolved: false },
    ],
  });

  console.log("Seeded users (alice, bob, carol) and sample documents.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
