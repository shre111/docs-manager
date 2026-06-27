import { loginSchema } from "@/lib/validation";
import { createSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, handleError } from "@/lib/http";

function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? email;
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export async function POST(req: Request) {
  try {
    const { email } = loginSchema.parse(await req.json());
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name: nameFromEmail(email) },
    });
    await createSession(user.id);
    return ok({ id: user.id, email: user.email, name: user.name });
  } catch (error) {
    return handleError(error);
  }
}
