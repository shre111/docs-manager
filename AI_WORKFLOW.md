# AI Workflow Note

## Tools used

- **Claude Code** (Anthropic's agentic CLI, Opus model) as the primary pair-programmer — used to
  plan the architecture, scaffold the app, write code, run the toolchain, and verify behavior.
- Standard CLI tooling it drove: `create-next-app`, `prisma`, `docker`, `vitest`, `curl`.

## Where AI materially sped things up

- **Planning the scope cut.** Before writing code, I had the model turn the open-ended prompt into a
  concrete, timeboxed plan: pick the depth areas (editing + sharing), the deliberate cuts
  (real-time, real auth), and the stack. This front-loaded the judgment calls.
- **Boilerplate at speed.** Prisma schema, the API route layer, zod schemas, and the React
  components (dashboard, TipTap editor, share dialog) were generated quickly so my time went to the
  design (the access-control model, the import pipeline, the autosave UX).
- **Verification harness.** The model wrote and ran an end-to-end smoke test (cookie-jar `curl`
  flows for login → create → edit → share → role enforcement → import), which caught issues faster
  than clicking through a browser.

## AI output I changed or rejected

- **Prisma 7 → 6.** The scaffold pulled Prisma 7, whose new driver-adapter / `prisma.config.ts`
  model added setup friction with no benefit at this scope. I rejected it and pinned the stable
  Prisma 6 line.
- **Duplicate editor extension.** The first editor config added `@tiptap/extension-underline`
  alongside StarterKit; a runtime warning revealed StarterKit v3 already includes Underline, so I
  dropped the redundant extension and centralized the extension list in one shared module.
- **Google Fonts at build time.** The default layout fetched Geist from Google Fonts during build —
  an avoidable network dependency and failure mode. I swapped it for a system font stack.
- **Environment realities over assumptions.** The "obvious" local DB on port 5432 failed because the
  dev machine already ran two native Postgres instances; rather than accept the generated default, I
  diagnosed the conflict and moved the container to port 5544. I also fixed `.gitignore` so
  `.env.example` is committed while real secrets stay ignored.

## How I verified correctness, UX, and reliability

- **Automated tests** (`npm test`): the authorization matrix (`resolveRole`) and the file-import
  conversion are unit-tested — the two highest-risk pieces of logic.
- **End-to-end API checks**: verified access isolation (non-collaborators get 404), role enforcement
  (viewers get 403 on edit/delete; editors can edit; only owners delete), and that `.md`, `.txt`,
  and a hand-crafted `.docx` all convert to correct ProseMirror JSON. Unsupported types return 415.
- **Build/typecheck**: `next build` passes TypeScript and page generation cleanly.
- **UX**: confirmed read-only mode for viewers, the owned-vs-shared dashboard split, and that
  formatting persists across refresh (structured JSON round-trip).

The principle throughout: AI handled volume and ran the checks; I owned the architecture, the scope
cuts, and every judgment call where the generated default was wrong for this context.
