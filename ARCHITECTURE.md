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
`owner | editor | commenter | viewer | null`; every document route resolves access through it, and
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

## Stretch features (all five implemented)

Each was chosen to add depth without destabilizing the core, and reuses existing infrastructure:

- **Real-time collaboration (CRDT)** — true multiplayer editing with **Yjs**. The editor uses TipTap's
  `Collaboration` + `CollaborationCaret`, bound to a `Y.Doc` synced over a small standalone WebSocket
  server (`collab-server.mjs`, ~150 lines using the Yjs sync + awareness protocols). Edits merge
  character-by-character with no last-write-wins clobbering, and **awareness** drives live named cursors
  and presence avatars. Bridging to durable storage: the first client to open a room **seeds the Y.Doc
  from the Postgres copy** (and re-seeds if the collab server restarts); the focused editor debounce-saves
  the document JSON back to Postgres, which keeps versions, export, and reload working off the same
  `Document.content`. The title is shared via a `Y.Map` so renames sync live too. The editor is loaded
  client-only (`dynamic(..., { ssr: false })`) because the WebSocket provider can't run during SSR.
- **Comments** — a `Comment` model with optional quoted text, resolve/reopen, and delete; gated by
  the new `canComment` capability so commenters participate but cannot edit.
- **Version history** — a `DocumentVersion` table. Snapshots are captured automatically (throttled to
  once per 30s of changes) and on demand, with one-click restore (which snapshots the current state
  first, so restores are themselves reversible).
- **Export** — Markdown via a small, unit-tested ProseMirror→Markdown serializer (no new dependency);
  PDF via a clean print view that the browser saves as PDF (no server-side PDF engine needed).
- **Role-based permissions** — three roles (Editor / Commenter / Viewer), resolved through the same
  single `resolveRole` function and capability helpers.

The UI was rebuilt on **shadcn/ui** (Base UI + Tailwind v4) with light/dark mode via `next-themes`.

## What I deliberately did *not* build

- **Production-grade collab infrastructure.** The WebSocket relay is in-memory and authorizes only by
  room id (the document id). *Next:* authenticate the WS handshake against the session and add a
  persistent Yjs store (e.g. y-leveldb / a database) so live state survives restarts independently of
  the Postgres snapshot.
- **Production auth** (passwords/OAuth). *Next:* magic-link or OAuth via NextAuth.
- **Anchored comments** tied to live text ranges (current comments quote a snapshot of the selection).

## Known constraints

- The collab server must be hosted separately from Vercel (serverless can't hold WebSockets); the rest
  of the app is fully functional without it — only live multiplayer requires it.
- Local Postgres is mapped to host port **5544** because two native Postgres instances already
  occupied 5432/5433 on the dev machine; production uses Neon over the standard URL.
