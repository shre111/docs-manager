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
- **`asChild` → `render`.** shadcn 4.x now ships on **Base UI** (not Radix), which replaces Radix's
  `asChild` with a `render` prop. The first pass used `asChild` everywhere and failed type-checking;
  I converted every trigger to the Base UI `render` pattern.
- **Theme toggle bug caught by a screenshot.** A headless-Chrome screenshot showed dark mode wasn't
  toggling — the handler compared `theme` (which is `"system"`) instead of `resolvedTheme`. AI's first
  version looked plausible but was wrong; the visual check caught it and I fixed the logic.
- **Markdown export without a DOM dependency.** Rather than pull in `turndown` (which needs a DOM in
  Node), I wrote a small, unit-tested ProseMirror→Markdown serializer — deterministic and dependency-free.
- **Environment realities over assumptions.** The "obvious" local DB on port 5432 failed because the
  dev machine already ran two native Postgres instances; I diagnosed the conflict and moved the
  container to port 5544. I also fixed `.gitignore` so `.env.example` is committed while secrets stay ignored.

## Stretch features + UI

After the core was solid, AI accelerated the breadth work: the `Presence`/`Comment`/`DocumentVersion`
models and their routes, and the shadcn/ui redesign (login, dashboard, editor with presence avatars,
comments panel, version history, export menu, dark mode). I made the realtime design call myself —
**polling + heartbeat over WebSockets** — because it runs on Vercel's serverless model with no paid
realtime service, which the brief requires.

## How I verified correctness, UX, and reliability

- **Automated tests** (`npm test`, 14 passing): the authorization matrix (`resolveRole`), the
  file-import conversion, and the Markdown export serializer — the highest-risk pieces of logic.
- **End-to-end API checks**: verified access isolation (non-collaborators get 404), role enforcement
  (commenters can comment but get 403 on edits; viewers read-only; only owners delete/manage shares),
  `.md`/`.txt`/`.docx` import, comments, presence heartbeat, version snapshot + restore, and Markdown export.
- **Build/typecheck**: `next build` passes TypeScript and generates all 18 routes cleanly.
- **Visual verification**: drove headless Chrome (puppeteer-core) to screenshot the login, dashboard,
  and editor (with the comments panel) in both light and dark mode — which is how the theme-toggle bug
  above was found.

The principle throughout: AI handled volume and ran the checks; I owned the architecture, the scope
cuts, and every judgment call where the generated default was wrong for this context.
