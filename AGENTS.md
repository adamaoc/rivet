# AGENTS.md — working on Rivet

Instructions for AI agents (and humans) changing this repo. Rivet is a **personal** TypeScript full-stack core. It is not a product, ecosystem, or public framework.

**Name:** Rivet (package: `rivet`). Keep branding and docs consistent with that spelling.

## Mission

Keep Rivet small, explicit, and fully owned. Prefer clarity and long-term readability over abstraction, convenience magic, or “framework completeness.”

If a change makes the core harder to hold in your head, do not make it.

## Non-negotiable principles

1. **Core fits in your head** — few files, obvious request → response path.
2. **Explicit over magic** — clear function calls; no hidden middleware stacks; no heavy CoC.
3. **Own the mental model** — routing, req/res, templates, content must stay changeable without fighting the tool.
4. **HTML and JSON are output adapters** — same handler style for pages and APIs.
5. **Data stays close and visible** — file-based content first; thin helpers; no heavy ORMs unless a real project forces it.
6. **Tooling is packaging, not architecture** — TS/tsx/node are fine; they must not drive design.
7. **Real projects shape the framework** — only add features when a concrete personal project needs them.
8. **Personal use first** — solo speed and ownership beat onboarding and ecosystem growth.

## Mental model (do not break this)

```
Request
  → Static file from publicDir? (GET/HEAD)
  → Router (method + path)
  → Handler → (content / view / layout / json) → Response
  → optional spaFallback on 404 (GET/HEAD, web-app)
  → notFound handler if unmatched (and no spa shell)
```

Handlers decide. Core stays dumb and visible.

## Repository map

| Path | What belongs here |
|------|-------------------|
| `src/core/` | Owned runtime only. Keep small. |
| `src/core/version.ts` | `RIVET_CORE_VERSION` |
| `src/core/types.ts` | `Request`, `Response`, `Handler`, `Method` |
| `src/core/response.ts` | `html`, `json`, `text`, `redirect` |
| `src/core/router.ts` | Method + path matching, `:params`, `notFound()`, including `patch` |
| `src/core/server.ts` | Node HTTP adapter, body parse, static, spaFallback, `serve()` |
| `src/core/static.ts` | `tryStatic()` — safe file serve |
| `src/core/export.ts` | `exportStatic()` — site-static HTML export |
| `src/core/template.ts` | Mustache-style `render`, disk `view()` |
| `src/core/layout.ts` | `layout()`, `page()` |
| `src/core/markdown.ts` | Small owned `markdown()` helper |
| `src/core/content.ts` | `getContent`, `getCollection`, frontmatter |
| `src/core/index.ts` | Barrel exports |
| `src/app.ts` | **Site sample** routes and handlers only |
| `src/views/` | HTML templates; layouts in `views/layouts/` |
| `content/` | File-based content collections |
| `public/` | Static assets (served by default) |
| `docs/project-shapes.md` | How to build site / site-static / api / web-app / electron |

**Do not** absorb project-specific routes, domain logic, or one-off helpers into `src/core/`.  
**Do not** add an `examples/` gallery of full apps — shapes are **documented**, not duplicated as mini-repos.

## Current helper surface

Use these; do not invent parallel abstractions with the same job:

- Version: `RIVET_CORE_VERSION`
- Responses: `html()`, `json()`, `text()`, `redirect()`
- Routing: `router.get/post/put/patch/delete(path, handler)`, `router.notFound(handler)`
- Server: `serve(router)`, `serve(router, port)`, `serve(router, { port, publicDir, spaFallback, spaFallbackExclude })`
- Static: `tryStatic(pathname)` (also automatic from `serve`)
- Export: `exportStatic({ pages, outDir?, publicDir? })`, `urlPathToFile(path)`
- Templates: `view(name, data)`, `render(template, data)`
- Layouts: `layout(layoutName, contentHtml, data)`, `page(viewName, data, layoutName?)`
- Content: `getContent(collection, slug)`, `getCollection(collection)`
- Markdown: `markdown(src)` (applied automatically to `.md` bodies in `getContent`)

Templates support `{{key}}`, `{{{raw}}}`, `{{#section}}`, `{{^inverted}}`, `{{.}}` for list items. Layouts expect rendered page HTML as `{{{content}}}`.

Frontmatter coerces booleans, numbers, quoted strings, and simple `[a, b]` lists. Not full YAML.

Invalid JSON bodies (`Content-Type: application/json`) yield **400** before the handler. So does a malformed URL. Errors while handling a request yield **500** and never end the process. `HEAD` matches `GET` routes and sends no body. `EADDRINUSE` logs a clear message and exits.

## How to extend Rivet

### Allowed pattern

- Add a **small, explicit helper** in the right place (`app.ts` or a new core file only if truly generic).
- Keep APIs as plain functions and types.
- Prefer zero new runtime dependencies. DevDependencies for TS/run tooling only unless unavoidable.
- Mirror existing style: short modules, clear names, no DI containers, no plugin registries.
- Document new public helpers in **README** and shape notes in **docs/project-shapes.md**.

### Not allowed without a real project need and a clear win

- Middleware stacks / global request pipelines
- Convention-heavy file-based routing frameworks
- ORMs, query builders, or opaque data layers “for completeness”
- Becoming Next.js / Remix / SvelteKit / Laravel-shaped
- Isomorphic / universal component SSR as a roadmap item
- Agent-centric design as the center of the architecture
- Dependency creep for features that can be ten lines of owned code
- Full example apps for every shape (docs only)

### Project shapes

Same core, different shells. See **[docs/project-shapes.md](docs/project-shapes.md)**.

| Shape | Summary |
|-------|---------|
| **site** | Templates + content + `public/` (this repo’s sample) |
| **site-static** | Site + `exportStatic` → `dist/` |
| **api** | `json()` only, `publicDir: false` |
| **web-app** | `/api` + Vite client; `publicDir` + `spaFallback` in prod |
| **electron** | Loopback Rivet + renderer client |

Do **not** bake React, Solid, Vite, or Electron into `src/core/`. Do **not** add a view-mode switch.

### Reasonable future work (only when needed)

Partials/components, richer form helpers, basic session/auth, thin DB helper — each as a small explicit addition, not a subsystem empire.

## Coding conventions

- **TypeScript**, Node-native APIs (`node:http`, `node:fs/promises`, `node:path`).
- Match existing module size and tone: readable over clever.
- Handlers return `Response` (or `Promise<Response>`). Do not invent alternate controller classes.
- Path params: `/users/:id` → `req.params.id`. Query: `req.query`.
- Views resolve under `src/views/{name}.html` (`.html` optional in the name).
- Content: `content/{collection}/{slug}.md` or `.json`; frontmatter stays intentionally small.
- Prefer editing `app.ts` + views + content for site features. Touch `core/` only when the runtime itself must change.
- When core APIs change, bump `RIVET_CORE_VERSION` in `version.ts`.
- Port: `process.env.PORT` or 3000.

## What “done” looks like

A good change:

- Leaves the core still scannable in one sitting
- Uses existing helpers instead of parallel systems
- Documents new public helpers in README if they are part of the intentional surface
- Updates `docs/project-shapes.md` when bootstrap guidance changes
- Does not add runtime deps without justification in the change description

## Run / check

```bash
npm install
npm run dev
# → http://localhost:3000
```

```bash
npm run typecheck
```

There is no formal test suite yet. Do not add a heavy test framework “because projects should have tests”; if tests appear, keep them as light and local as the core.

## Documentation

- **README.md** — human-facing overview, principles, API surface, run instructions, “what this is not.”
- **docs/project-shapes.md** — how to assemble site / site-static / api / web-app / electron.
- **AGENTS.md** — this file: agent operating constraints and repo map.

When principles and implementation diverge, **prefer the principles** and either fix the code or note the gap honestly. Do not grow Rivet in the abstract to satisfy documentation completeness.

## Definition of Rivet (for agents)

Rivet is a tiny, explicit TypeScript full-stack starter whose core is small enough to hold in your head, designed for personal projects, and deliberately continuous with a preference for owned, legible architecture over framework abstraction. Project shapes are documented recipes around that core — not alternate frameworks and not an isomorphic metaframework.
