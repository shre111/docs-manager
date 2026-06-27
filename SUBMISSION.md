# Submission — Ajaia Docs

A lightweight collaborative document editor (Google-Docs-inspired) built for the AI-Native Full
Stack Developer assignment.

## Links

> Fill these in before submitting.

- **Live product URL:** _<https://...vercel.app>_
- **Walkthrough video (unlisted):** _<https://...>_ (also in `WALKTHROUGH.txt`)
- **Google Drive folder:** _<https://drive.google.com/...>_

## Test credentials

Auth is passwordless. On the login page, click a demo account or enter any email.

| Email | Seeded role |
|---|---|
| `alice@ajaia.test` | Owner of the sample documents |
| `bob@ajaia.test` | Editor on a shared document |
| `carol@ajaia.test` | Viewer on a shared document |

**Sharing demo:** sign in as Alice → open a doc → **Share** → add `bob@ajaia.test` as Editor →
sign out → sign in as Bob → it appears under *Shared with me* and is editable.

## What's included

| File / folder | Description |
|---|---|
| `src/app` | Pages (login, dashboard, editor) and API route handlers |
| `src/lib` | `access.ts` (authz), `auth.ts` (session), `import.ts` (file→doc), `validation.ts`, `prisma.ts`, `tiptap.ts`, `http.ts` |
| `src/components` | `Dashboard.tsx`, `Editor.tsx`, `ShareDialog.tsx` |
| `prisma/` | `schema.prisma`, `seed.ts` |
| `tests/` | `access.test.ts`, `import.test.ts` (Vitest) |
| `docker-compose.yml` | Local Postgres |
| `README.md` | Setup, run, and deploy instructions |
| `ARCHITECTURE.md` | Priorities, tradeoffs, and what was cut |
| `AI_WORKFLOW.md` | How AI was used, changed, and verified |
| `.env.example` | Required environment variables |

## Feature status

**Working end to end:**
- Document create / rename / edit / reopen with rich-text (bold, italic, underline, H1–H3, lists)
- Debounced autosave with status indicator; formatting persists across refresh
- File import: `.txt`, `.md`, `.docx` → new editable document (≤2MB; unsupported types rejected)
- Sharing by email with Viewer / Editor roles; owned-vs-shared dashboard with role badges
- Access control enforced server-side (owner / editor / viewer; non-collaborators get 404)
- Persistence in Postgres; validation + consistent error handling
- Automated tests; production deployment

**Intentionally incomplete (see ARCHITECTURE.md):**
- No real-time co-editing (single-writer, last-write-wins)
- Mocked auth (no passwords/OAuth)
- No raw-file blob storage; no version history or export yet

**With another 2–4 hours:** presence indicators → Yjs real-time editing; document version history;
export to Markdown/PDF; real auth via NextAuth.

## Run locally (summary)

```bash
npm install
docker compose up -d
cp .env.example .env
npm run db:push && npm run db:seed
npm run dev    # http://localhost:3000
npm test       # run the test suite
```
