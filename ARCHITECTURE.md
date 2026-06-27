# Architecture Note

## What I built

A single Next.js (App Router) application that is both the frontend and the API, backed by
Postgres via Prisma. The product slice covers the four required surfaces — editing, file upload,
sharing, and persistence — plus engineering quality (tests, validation, deployment, docs).

## Key decisions and why

**One framework, one deploy target (Next.js + Vercel).** With a 4–6h budget, the biggest risk is
integration overhead between a separate SPA and API. Next.js App Router puts route handlers and UI
in one repo with one free deploy path, so I spent time on product depth instead of glue.

**TipTap with JSON persistence.** Rich text is only as good as its persistence. TipTap (ProseMirror)
gives bold/italic/underline/headings/lists out of the box and serializes to a structured JSON
document. Storing that JSON (not HTML) in a `jsonb` column means formatting round-trips losslessly
and the same schema validates imports. The TipTap extension list lives in one module
(`src/lib/tiptap.ts`) so the editor, the import pipeline, and the tests all share an identical schema.

**Authorization as a single, tested function.** Sharing is the area most likely to have a security
bug, so it gets the most rigor. `resolveRole(userId, doc)` is a pure function returning
`owner | editor | viewer | null`; every document route resolves access through it before acting, and
non-collaborators receive a 404 (existence is not leaked). The pure core is unit-tested
exhaustively without a database, and `canEdit` / `canManage` derive capabilities from the role so
the rules live in exactly one place.

**Mocked auth, deliberately.** The brief permits seeded/mocked auth. Real auth (passwords/OAuth)
would burn hours and add reviewer friction without testing the product. Instead: a signed-JWT
httpOnly cookie, seeded users, and one-click sign-in. This makes the sharing flow trivial to demo,
which is what reviewers actually need.

**Imports convert to documents.** The most product-relevant upload behavior is "drop a file, get an
editable doc." `.docx` → HTML via `mammoth`, `.md` → HTML via `marked`, `.txt` → escaped paragraphs;
all then flow through the shared TipTap schema to JSON. I do not store the raw file as a blob — that
would require object storage (an external paid dependency) for no added product value here.

**Autosave over a Save button.** A debounced (~800ms) autosave with a visible status indicator
matches the Google-Docs mental model and removes a class of "I lost my work" bugs.

## Data model

`User` → owns many `Document`s. `DocumentShare` is the join between a user and a document with a
`role` enum (`VIEWER | EDITOR`), uniquely keyed on `(documentId, userId)`. Cascade deletes keep
shares consistent when a document or user is removed.

## Validation & error handling

All API inputs are parsed with zod. A single `handleError` helper maps `ZodError` → 400,
`UnauthorizedError` → 401, and unexpected errors → 500 with a consistent `{ error }` shape, so the
client can surface a meaningful message everywhere. Document content is additionally guarded to be a
ProseMirror `doc` before it is written.

## What I deprioritized (and would do next)

**Working today:** auth/session, document CRUD, rich-text editing with autosave, `.txt`/`.md`/`.docx`
import, viewer/editor sharing with enforced access control, owned-vs-shared dashboard, persistence,
validation/error handling, automated tests, deployment.

**Intentionally cut:**
- **Real-time collaboration** (CRDT/WebSockets). High effort; the assignment rewards depth over
  breadth. The sharing/roles model is the depth area instead. *Next 2–4h:* presence indicators, then
  Yjs for true co-editing.
- **Production auth.** *Next:* magic-link or OAuth via NextAuth.
- **Versioning & export.** *Next:* a `DocumentVersion` snapshot table and export to Markdown/PDF
  (the conversion plumbing already exists in reverse).
- **Granular permissions** beyond viewer/editor (e.g. comment-only, link sharing).

## Known constraints

- Last-write-wins on concurrent edits (acceptable for single-writer; documented).
- Local Postgres is mapped to host port **5544** because two native Postgres instances already
  occupied 5432/5433 on the dev machine; production uses Neon over the standard URL.
