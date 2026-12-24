# Rivet

A tiny, explicit TypeScript full-stack **core** whose runtime is small enough to hold in your head. Built for personal projects — not as a public framework, product, or ecosystem.

Rivet continues a long preference (from an old PHP MVC stub and related 2014–2018 projects) for owned, legible architecture over framework abstraction.

## One-sentence definition

> Rivet is a tiny owned TypeScript server core for personal projects: the same handlers for HTML and JSON, file content when you want it, and clear docs for sites, static export, APIs, web apps (API + client), and Electron — not a React/Svelte metaframework.

## Principles

These are non-negotiable:

1. **The core must fit in your head.** A small number of files. You should open the core and quickly see how a request becomes a response.
2. **Explicit over magic.** No hidden middleware stacks, no heavy convention-over-configuration, no large dependency surface.
3. **Own the mental model.** Routing, request/response, templating, and content loading stay understandable and changeable.
4. **HTML and JSON are just output adapters.** Same handler style for pages and APIs.
5. **Data stays close and visible.** File-based content is first-class. Models stay thin.
6. **Tooling is packaging, not architecture.** TypeScript and a simple dev runner are fine; they are not the design.
7. **Real projects shape the framework.** Only add features when a real personal project needs them.
8. **Personal use first.** Optimize for solo speed, clarity, and long-term ownership.

## Mental model

```
Request
  → Static file? (publicDir)
  → Router matches method + path
  → Handler runs
      - optionally loads content / data
      - renders a view (or builds JSON)
      - optionally wraps in a layout
  → optional spaFallback on 404 (web-app)
  → Response (html / json / etc.)
```

## Quick start

This repository is a **site-shaped** sample (blog-style pages + a couple of JSON routes). Copy `src/core/` into other projects when you want a different shape.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Override the port with `PORT=4000 npm run dev`.

| Script | What it does |
|--------|----------------|
| `npm run dev` | `tsx watch src/app.ts` — reload on change |
| `npm start` | Run without watch |
| `npm run typecheck` | `tsc --noEmit` |

## Project shapes (how to bootstrap)

Rivet is **one core**. Versatility comes from **how you assemble a project**, not from modes baked into the runtime.

| Shape | When | Docs |
|-------|------|------|
| **site** | Marketing, blog, portfolio — server HTML | [docs/project-shapes.md](docs/project-shapes.md#1-site--marketing-blog-portfolio) |
| **site-static** | Same, then export HTML to `dist/` for a CDN | [site-static](docs/project-shapes.md#2-site-static--mostly-statically-rendered) |
| **api** | JSON only, no UI | [api](docs/project-shapes.md#3-api--pure-json) |
| **web-app** | Rivet `/api` + Vite client (Solid/React/…) | [web-app](docs/project-shapes.md#4-web-app--api--client-solid--react--) |
| **electron** | Desktop; Rivet on loopback + renderer UI | [electron](docs/project-shapes.md#5-electron--desktop) |

Full recipes, trees, scripts, and “what not to do”: **[docs/project-shapes.md](docs/project-shapes.md)**.

There is **no examples/ app gallery** in-repo — keep the tree small; shapes live in docs. This sample app remains a living **site**.

### What Rivet is not

Not Next.js, Remix, SvelteKit, or Laravel. Not an isomorphic component framework (no “same UI tree on server and client” goal). Not a Vite/Electron meta-tool.

**Easy** means: quick to start a shape, and quick to understand a bug by reading core. It does **not** mean feature parity with metaframeworks.

## Project tree (this repo — site sample)

```
rivet/
  src/
    core/           ← the owned runtime (keep this small)
    views/
    app.ts          ← routes and handlers (site sample)
  content/
  public/
  docs/
    project-shapes.md
```

Handlers live in `app.ts` (split later only if a project grows). Views are plain HTML. Content is just files. **Vendoring:** copy `src/core/` into each personal project; compare `RIVET_CORE_VERSION` when upgrading.

## Core surface

| Module | Role |
|--------|------|
| `version.ts` | `RIVET_CORE_VERSION` — stamp for vendored copies |
| `types.ts` | `Request`, `Response`, `Handler`, `Method` |
| `response.ts` | `html()`, `json()`, `text()`, `redirect()` |
| `router.ts` | `get` / `post` / `put` / `patch` / `delete`, `:params`, `notFound()` |
| `server.ts` | `serve(router, { port, publicDir, spaFallback })` — Node `http`, zero runtime deps |
| `static.ts` | `tryStatic()` — files under a public dir |
| `export.ts` | `exportStatic()` — write HTML pages (+ public) for static hosts |
| `template.ts` | `render()`, `view()` — mustache-style templates |
| `layout.ts` | `layout()`, `page()` |
| `markdown.ts` | `markdown()` — small MD → HTML helper |
| `content.ts` | `getContent()`, `getCollection()` |
| `index.ts` | Public re-exports |

### Response helpers

```ts
html(body, status?)
json(data, status?)
text(body, status?)
redirect(location, status?)  // default 302
```

### Routing

```ts
const router = new Router();

router.get("/", async () => html(await page("home/index", { title: "Home" })));
router.get("/api/posts", async () => json(await getCollection("posts")));
router.get("/users/:id", (req) => json({ id: req.params.id }));
router.patch("/api/items/:id", (req) => json({ id: req.params.id, ...(req.body as object) }));

router.notFound(async () =>
  html(await page("errors/404", { title: "Not found", heading: "Not found", message: "…" }), 404)
);

serve(router); // PORT env or 3000
```

### Server options

```ts
serve(router, {
  port: 3000,
  publicDir: "public",              // or "client/dist", or false for pure API
  spaFallback: "client/dist/index.html", // web-app client routes after 404
  spaFallbackExclude: ["/api"],     // default
});
```

- Invalid `Content-Type: application/json` bodies → **400** `{ "error": "Invalid JSON body" }` (before your handler).
- Malformed URL or `Host` header → **400** `{ "error": "Bad request" }`. A bad escape in the path (`/%E0%A4%A`) → **404**. Any other error → **500**; the server keeps running.
- `HEAD` runs the matching `GET` route and sends the same status and headers with no body.
- Port already in use → clear message and process exit (no unhandled `EADDRINUSE` crash).

### Static files

Files in `public/` are served automatically (default `publicDir`):

- `public/css/main.css` → `/css/main.css` (also `/public/css/main.css`)

Disable with `serve(router, { publicDir: false })`.

### Static export (site-static)

```ts
import { page, getCollection, exportStatic } from "./core/index.ts";

const posts = await getCollection("posts");
await exportStatic({
  pages: [
    { path: "/", html: await page("home/index", { title: "Home", posts }) },
    // …more paths you list explicitly
  ],
  outDir: "dist",
  publicDir: "public",
});
```

See [site-static](docs/project-shapes.md#2-site-static--mostly-statically-rendered).

### Templates

Mustache-style tags:

- `{{key}}` — HTML-escaped
- `{{{key}}}` — raw
- `{{#section}}...{{/section}}` — truthy / array loops
- `{{^section}}...{{/section}}` — inverted
- `{{.}}` — current item in a list (e.g. tags)

```ts
const body = await view("home/index", { heading: "Hi" });
const full = await layout("main", body, { title: "Home", year: 2026 });
const pageHtml = await page("posts/show", { post }, "main");
```

Layouts receive the rendered page as `{{{content}}}`.

### File-based content

```ts
const post = await getContent("posts", "hello-world");
// → { slug, body (HTML), raw (markdown source), title, date, tags, … }

const posts = await getCollection("posts");
// sorted by date desc when date is present
```

Content lives under `content/{collection}/{slug}.md` (or `.json`). Frontmatter supports scalars, booleans, numbers, quoted strings, and simple lists:

```md
---
title: Hello World
date: 2026-07-20
tags: [intro, framework]
draft: false
---

Markdown body with **bold** and lists.
```

`.md` bodies are rendered to HTML via `markdown()` (owned subset, not full CommonMark).

## Sample routes (this repo)

| Method | Path | Response |
|--------|------|----------|
| GET | `/` | Home + recent posts |
| GET | `/posts` | Post index |
| GET | `/posts/:slug` | Single post |
| GET | `/about` | About |
| GET | `/api/posts` | JSON collection |
| GET | `/api/posts/:slug` | JSON item |
| * | unmatched | Layout-aware 404 |

This sample is a **site**: HTML pages + the same posts as JSON. Mutation APIs, CORS, and SPA clients belong in their own projects (see [project shapes](docs/project-shapes.md)).

## Extending Rivet

Prefer a small, explicit helper over a new abstraction layer. Keep `src/core/` genuinely small. Project-specific code belongs in `app.ts`, `views/`, `content/`, or your client app — not absorbed into core.

Reasonable future additions **when a real personal project needs them**: partials, form helpers, thin session/auth, a thin database helper. Avoid dependency creep; zero runtime dependencies is a feature.

## Lineage

| Old pattern | Rivet equivalent |
|-------------|------------------|
| PHP front controller | `Router` + `serve()` |
| Controller + `view()` | Handlers + `view()` / `page()` |
| Header/footer includes | `layout()` / `page()` |
| JSON models / content files | `getContent` / `getCollection` |
| API-only site | Same handlers returning `json()` |

Working name: **Rivet** — structural, holds pieces together, no pretension.
