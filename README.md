# Ajaia Docs

A lightweight, collaborative document editor inspired by Google Docs. Create rich-text
documents, import files, and share them with teammates as viewers or editors.

> Built as a timeboxed product slice. See [ARCHITECTURE.md](./ARCHITECTURE.md) for what was
> prioritized and intentionally cut, and [AI_WORKFLOW.md](./AI_WORKFLOW.md) for how AI was used.

## Features

- **Rich-text editing** — bold, italic, underline, H1–H3, bulleted & numbered lists (TipTap / ProseMirror).
- **Documents** — create, rename (inline title), edit, and reopen. Content persists as structured JSON.
- **Autosave** — debounced save with a live status indicator ("Saving…" / "All changes saved").
- **File import** — turn a `.txt`, `.md`, or `.docx` file into a new editable document (max 2MB).
- **Sharing** — share by email with **Viewer** (read-only) or **Editor** (can edit) roles.
- **Dashboard** — clear split between **My documents** and **Shared with me** (with role badges).
- **Access control** — owner / editor / viewer enforced on every API route; non-collaborators get 404.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript |
| Editor | TipTap (ProseMirror), content stored as JSON |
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
| `carol@ajaia.test` | Viewer on a shared document |

To demo sharing: sign in as **Alice**, open a document, click **Share**, add `bob@ajaia.test` as
Editor. Sign out, sign in as **Bob** — the document appears under *Shared with me* and is editable.
Re-share as Viewer to see read-only mode.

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

Two suites cover the highest-risk logic:

- `tests/access.test.ts` — the authorization matrix (owner / editor / viewer / no-access).
- `tests/import.test.ts` — file → ProseMirror conversion for Markdown and plain text.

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

- **No real-time co-editing.** Saves are single-writer, last-write-wins.
- **Mocked auth** (no passwords/OAuth) — appropriate for a demo, not production.
- **Imports convert to a document**; the original file is not stored as a downloadable blob.
- Supported import types: `.txt`, `.md`, `.docx` only (stated in the UI and enforced server-side).
