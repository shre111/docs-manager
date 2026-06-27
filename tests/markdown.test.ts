import { describe, it, expect } from "vitest";
import { docToMarkdown } from "@/lib/markdown";

const doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Hello " },
        { type: "text", marks: [{ type: "bold" }], text: "bold" },
        { type: "text", text: " and " },
        { type: "text", marks: [{ type: "italic" }], text: "italic" },
      ],
    },
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "two" }] }] },
      ],
    },
    {
      type: "orderedList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "first" }] }] },
      ],
    },
  ],
};

describe("docToMarkdown", () => {
  it("serializes headings, marks, and lists to Markdown", () => {
    const md = docToMarkdown(doc);
    expect(md).toContain("# Title");
    expect(md).toContain("Hello **bold** and *italic*");
    expect(md).toContain("- one");
    expect(md).toContain("- two");
    expect(md).toContain("1. first");
  });

  it("returns empty string for non-doc input", () => {
    expect(docToMarkdown({})).toBe("");
    expect(docToMarkdown(null)).toBe("");
  });

  it("round-trips underline as inline HTML", () => {
    const md = docToMarkdown({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", marks: [{ type: "underline" }], text: "x" }] },
      ],
    });
    expect(md).toContain("<u>x</u>");
  });
});
