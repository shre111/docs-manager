import path from "node:path";
import { generateJSON } from "@tiptap/html/server";
import { marked } from "marked";
import mammoth from "mammoth";
import { editorExtensions } from "@/lib/tiptap";

export const SUPPORTED_IMPORT_EXTENSIONS = [".txt", ".md", ".markdown", ".docx"];
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export class ImportError extends Error {}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function txtToHtml(text: string): string {
  const blocks = text.split(/\r?\n\s*\r?\n/).filter((b) => b.trim().length > 0);
  if (blocks.length === 0) return "<p></p>";
  return blocks
    .map((block) => `<p>${escapeHtml(block).replace(/\r?\n/g, "<br>")}</p>`)
    .join("");
}

export function htmlToDoc(html: string) {
  return generateJSON(html.trim() || "<p></p>", editorExtensions);
}

export type ImportResult = { title: string; content: object };

export async function importFileToDoc(
  filename: string,
  buffer: Buffer,
): Promise<ImportResult> {
  const ext = path.extname(filename).toLowerCase();
  const title = (path.basename(filename, path.extname(filename)) || "Imported document").slice(0, 200);

  let html: string;
  if (ext === ".docx") {
    html = (await mammoth.convertToHtml({ buffer })).value;
  } else if (ext === ".md" || ext === ".markdown") {
    html = await marked.parse(buffer.toString("utf8"));
  } else if (ext === ".txt") {
    html = txtToHtml(buffer.toString("utf8"));
  } else {
    throw new ImportError(
      `Unsupported file type "${ext}". Supported: ${SUPPORTED_IMPORT_EXTENSIONS.join(", ")}`,
    );
  }

  return { title, content: htmlToDoc(html) };
}
