# Ajaia Docs

A lightweight, collaborative document editor inspired by Google Docs. Create rich-text
documents, import files, and share them with teammates as viewers or editors.

> Built as a timeboxed product slice. See [ARCHITECTURE.md](./ARCHITECTURE.md) for what was
> prioritized and intentionally cut, and [AI_WORKFLOW.md](./AI_WORKFLOW.md) for how AI was used.

## Features

**Core**

- **Rich-text editing** — bold, italic, underline, H1–H3, lists, quote, code block, undo/redo (TipTap / ProseMirror).
- **Documents** — create, rename (inline title), edit, and reopen. Content persists as structured JSON.
- **Autosave** — debounced save with a live status indicator ("Saving…" / "Saved").
- **File import** — turn a `.txt`, `.md`, or `.docx` file into a new editable document (max 2MB).
- **Sharing** — share by email with **Editor**, **Commenter**, or **Viewer** roles.
- **Dashboard** — clear split between **My documents** and **Shared with me** (with role badges).
- **Access control** — owner / editor / commenter / viewer enforced on every API route; non-collaborators get 404.

**Stretch features (all implemented)**

- **Real-time collaboration** — live content sync (a collaborator's edits appear in your editor
  within ~3s, applied only while you're idle so your typing is never overwritten) plus live presence
  avatars showing who is viewing vs. editing. Polling-based, so it runs on serverless with no extra service.
- **Comments** — threaded document comments with optional quoted text, resolve/reopen, and delete.
- **Version history** — automatic throttled snapshots + manual "save version", with one-click restore.
- **Export** — download as **Markdown**, or **Export to PDF** via a clean print view.
- **Role-based permissions** — three roles beyond basic access (Editor / Commenter / Viewer).
- **Polished UI** — shadcn/ui components, light/dark mode, modern layout.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript |
| Editor | TipTap (ProseMirror), content stored as JSON |
| UI | shadcn/ui (Base UI) + Tailwind CSS v4 + lucide icons + next-themes (dark mode) |
| Database | PostgreSQL + Prisma ORM |
| Auth | Signed-JWT cookie session with seeded users (mocked, by design) |
| Validation | zod |
| Tests | Vitest |
| Hosting | Vercel (app) + Neon (Postgres) |

## Demo accounts

Auth is intentionally simplified: **no passwords**. Sign in with a demo account (one click on the
login page) or any email — an account is created on first sign-in.

| Email | Role in seed data |
|---|---|
| `alice@ajaia.test` | Owns the sample documents |
| `bob@ajaia.test` | Editor on a shared document |
| `carol@ajaia.test` | Commenter on a shared document |

To demo sharing: sign in as **Alice**, open a document, click **Share**, add `bob@ajaia.test` as
Editor. Sign out, sign in as **Bob** — the document appears under *Shared with me* and is editable.
Sign in as **Carol** (Commenter) to see comment-only access; open two browser windows on the same
document to see live presence avatars.

## Run locally

Prerequisites: **Node 20+** and **Docker** (for local Postgres). No Docker? See the note below.

```bash
# 1. Install dependencies
npm install

# 2. Start Postgres (host port 5544 to avoid clashing with a local Postgres)
docker compose up -d

# 3. Configure environment
cp .env.example .env        # defaults already point at the docker DB

# 4. Create the schema and seed demo data
npm run db:push
npm run db:seed

# 5. Start the app
npm run dev                 # http://localhost:3000
```

**No Docker?** Point `DATABASE_URL` in `.env` at any Postgres instance (e.g. a free
[Neon](https://neon.tech) database), then run steps 4–5.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (runs `prisma generate` first) |
| `npm test` | Run the Vitest suite |
| `npm run db:push` | Sync the Prisma schema to the database |
| `npm run db:seed` | Seed demo users and sample documents (idempotent) |
| `npm run db:reset` | Drop, recreate, and re-seed the database |

## Tests

```bash
npm test
```

Three suites cover the highest-risk logic:

- `tests/access.test.ts` — the authorization matrix (owner / editor / commenter / viewer / no-access).
- `tests/import.test.ts` — file → ProseMirror conversion for Markdown and plain text.
- `tests/markdown.test.ts` — ProseMirror → Markdown export serializer.

## Deployment (Vercel + Neon)

1. Create a free Postgres database on [Neon](https://neon.tech) and copy its connection string.
2. Import this repo into [Vercel](https://vercel.com).
3. Set environment variables in Vercel:
   - `DATABASE_URL` — the Neon connection string.
   - `AUTH_SECRET` — a random secret (`openssl rand -base64 32`).
4. Deploy. Then push the schema and seed once against the production DB:
   ```bash
   DATABASE_URL="<neon-url>" npx prisma db push
   DATABASE_URL="<neon-url>" npm run db:seed
   ```

## Limitations (by design)

- **Real-time sync is polling-based and last-write-wins**, not a CRDT. Edits propagate within ~3s and
  are applied only while you're idle (so your own typing is never clobbered), but two people typing in
  the exact same spot at the exact same time resolve to the last writer — there is no character-level merge.
- **Mocked auth** (no passwords/OAuth) — appropriate for a demo, not production.
- **Imports convert to a document**; the original file is not stored as a downloadable blob.
- **PDF export** uses the browser's print-to-PDF (a clean print view) — no server-side PDF engine.
- Supported import types: `.txt`, `.md`, `.docx` only (stated in the UI and enforced server-side).
