type PMMark = { type: string; attrs?: Record<string, unknown> };
type PMNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PMNode[];
  text?: string;
  marks?: PMMark[];
};

function escapeInline(text: string): string {
  return text.replace(/([\\`*_[\]])/g, "\\$1");
}

function renderInlineNode(node: PMNode): string {
  if (node.type === "hardBreak") return "  \n";
  if (node.type !== "text") return node.content ? renderInline(node.content) : "";

  const marks = node.marks ?? [];
  const has = (t: string) => marks.some((m) => m.type === t);

  let text = has("code") ? `\`${node.text ?? ""}\`` : escapeInline(node.text ?? "");
  if (has("bold")) text = `**${text}**`;
  if (has("italic")) text = `*${text}*`;
  if (has("strike")) text = `~~${text}~~`;
  if (has("underline")) text = `<u>${text}</u>`;

  const link = marks.find((m) => m.type === "link");
  const href = link?.attrs?.href;
  if (typeof href === "string") text = `[${text}](${href})`;

  return text;
}

function renderInline(nodes?: PMNode[]): string {
  return (nodes ?? []).map(renderInlineNode).join("");
}

function renderList(node: PMNode, indent: string, ordered: boolean): string {
  let out = "";
  let i = 1;
  for (const item of node.content ?? []) {
    const marker = ordered ? `${i}. ` : "- ";
    const blocks = item.content ?? [];
    const first = blocks[0]?.type === "paragraph" ? renderInline(blocks[0].content) : "";
    out += `${indent}${marker}${first}\n`;
    for (let k = 1; k < blocks.length; k++) {
      const b = blocks[k];
      if (b.type === "bulletList" || b.type === "orderedList") {
        out += renderList(b, `${indent}  `, b.type === "orderedList");
      } else if (b.type === "paragraph") {
        out += `${indent}  ${renderInline(b.content)}\n`;
      }
    }
    i++;
  }
  return `${out}\n`;
}

function renderBlock(node: PMNode, indent: string): string {
  switch (node.type) {
    case "paragraph":
      return `${indent}${renderInline(node.content)}\n\n`;
    case "heading": {
      const level = Number(node.attrs?.level ?? 1);
      return `${"#".repeat(level)} ${renderInline(node.content)}\n\n`;
    }
    case "bulletList":
      return renderList(node, indent, false);
    case "orderedList":
      return renderList(node, indent, true);
    case "blockquote":
      return (
        renderBlocks(node.content ?? [])
          .trim()
          .split("\n")
          .map((line) => `> ${line}`.trimEnd())
          .join("\n") + "\n\n"
      );
    case "codeBlock": {
      const lang = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const text = (node.content ?? []).map((c) => c.text ?? "").join("");
      return `\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
    }
    case "horizontalRule":
      return "---\n\n";
    default:
      if (node.content) return renderBlocks(node.content, indent);
      return "";
  }
}

function renderBlocks(nodes: PMNode[], indent = ""): string {
  return nodes.map((n) => renderBlock(n, indent)).join("");
}

export function docToMarkdown(doc: unknown): string {
  const root = doc as PMNode;
  if (!root || root.type !== "doc" || !root.content) return "";
  return `${renderBlocks(root.content).trim()}\n`;
}
