import { describe, it, expect } from "vitest";
import { importFileToDoc, htmlToDoc, ImportError } from "@/lib/import";

type Node = { type: string; attrs?: Record<string, unknown>; content?: Node[]; text?: string; marks?: { type: string }[] };

function findFirst(node: Node, type: string): Node | undefined {
  if (node.type === type) return node;
  for (const child of node.content ?? []) {
    const found = findFirst(child, type);
    if (found) return found;
  }
  return undefined;
}

function textOf(node: Node): string {
  if (node.text) return node.text;
  return (node.content ?? []).map(textOf).join("");
}

describe("htmlToDoc", () => {
  it("produces a valid ProseMirror doc and falls back to an empty paragraph", () => {
    const empty = htmlToDoc("") as Node;
    expect(empty.type).toBe("doc");
    expect(empty.content?.[0]?.type).toBe("paragraph");
  });
});

describe("importFileToDoc", () => {
  it("converts markdown headings, bold and lists into structured nodes", async () => {
    const md = "# Title\n\nHello **world**\n\n- one\n- two\n";
    const { title, content } = await importFileToDoc("notes.md", Buffer.from(md, "utf8"));
    const doc = content as Node;

    expect(title).toBe("notes");

    const heading = findFirst(doc, "heading");
    expect(heading?.attrs?.level).toBe(1);
    expect(textOf(heading!)).toBe("Title");

    const para = doc.content?.find((n) => n.type === "paragraph");
    expect(para && textOf(para)).toContain("world");
    expect(JSON.stringify(doc)).toContain('"bold"');

    expect(findFirst(doc, "bulletList")).toBeDefined();
  });

  it("converts plain text paragraphs", async () => {
    const txt = "First paragraph.\n\nSecond paragraph.";
    const { content } = await importFileToDoc("readme.txt", Buffer.from(txt, "utf8"));
    const doc = content as Node;
    const paragraphs = (doc.content ?? []).filter((n) => n.type === "paragraph");
    expect(paragraphs.length).toBe(2);
    expect(textOf(paragraphs[0])).toBe("First paragraph.");
  });

  it("rejects unsupported file types", async () => {
    await expect(importFileToDoc("image.png", Buffer.from(""))).rejects.toBeInstanceOf(ImportError);
  });
});
