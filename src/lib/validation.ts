import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, "Title cannot be empty").max(200).optional(),
    content: z.unknown().optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Nothing to update",
  });

export const shareSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["VIEWER", "COMMENTER", "EDITOR"]),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  quote: z.string().trim().max(500).optional(),
});

export const updateCommentSchema = z.object({
  resolved: z.boolean(),
});

export const createVersionSchema = z.object({
  label: z.string().trim().min(1).max(120).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ShareInput = z.infer<typeof shareSchema>;
