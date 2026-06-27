import path from "node:path";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/http";
import {
  importFileToDoc,
  ImportError,
  SUPPORTED_IMPORT_EXTENSIONS,
  MAX_IMPORT_BYTES,
} from "@/lib/import";

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("No file uploaded", 400);

    const ext = path.extname(file.name).toLowerCase();
    if (!SUPPORTED_IMPORT_EXTENSIONS.includes(ext)) {
      return fail(`Unsupported file type. Supported: ${SUPPORTED_IMPORT_EXTENSIONS.join(", ")}`, 415);
    }
    if (file.size > MAX_IMPORT_BYTES) {
      return fail("File is too large (max 2MB)", 413);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { title, content } = await importFileToDoc(file.name, buffer);

    const doc = await prisma.document.create({
      data: { ownerId: user.id, title, content: content as Prisma.InputJsonValue },
      select: { id: true },
    });

    return ok({ id: doc.id }, 201);
  } catch (error) {
    if (error instanceof ImportError) return fail(error.message, 400);
    return handleError(error);
  }
}
