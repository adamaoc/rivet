# Rivet

A tiny, explicit TypeScript full-stack starter whose core is small enough to hold in your head. Built for personal projects — not as a public framework, product, or ecosystem.

Rivet continues a long preference (from an old PHP MVC stub and related 2014–2018 projects) for owned, legible architecture over framework abstraction.

## One-sentence definition

Rivet is a small TypeScript full-stack core: method + path → handler → HTML or JSON, with file-based content and mustache-style templates — no runtime framework dependencies.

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
  → Static file? (public/)
  → Router matches method + path
  → Handler runs
      - optionally loads content / data
      - renders a view (or builds JSON)
      - optionally wraps in a layout
  → Response (html / json / etc.)
```

## Quick start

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

## Project shape

```
rivet/
  src/
    core/           ← the owned runtime (keep this small)
      types.ts
      response.ts
      router.ts
      server.ts
      static.ts
      template.ts
      markdown.ts
      content.ts
      layout.ts
      index.ts
    views/
      layouts/
        main.html
      home/
      posts/
      about/
      errors/
    app.ts          ← routes and handlers
  content/          ← file-based content (markdown + frontmatter, or JSON)
    posts/
  public/           ← static assets (css, images, …)
```

Handlers live in `app.ts` (split later only if a project grows). Views are plain HTML. Content is just files.

## Core surface

| Module | Role |
|--------|------|
| `types.ts` | `Request`, `Response`, `Handler`, `Method` |
| `response.ts` | `html()`, `json()`, `text()`, `redirect()` |
| `router.ts` | `Router` — `get` / `post` / `put` / `delete`, `:params`, `notFound()` |
| `server.ts` | `serve(router, { port, publicDir })` — Node `http`, zero runtime deps |
| `static.ts` | `tryStatic()` — files under `public/` |
| `template.ts` | `render()`, `view()` — mustache-style templates |
| `layout.ts` | `layout()`, `page()` — wrap views in a layout |
| `markdown.ts` | `markdown()` — small MD → HTML helper |
| `content.ts` | `getContent()`, `getCollection()` — files + frontmatter |
| `index.ts` | Public re-exports from core |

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

router.notFound(async () =>
  html(await page("errors/404", { title: "Not found", heading: "Not found", message: "…" }), 404)
);

serve(router); // PORT env or 3000
```

### Static files

Files in `public/` are served automatically:

- `public/css/main.css` → `/css/main.css` (also `/public/css/main.css`)

Disable with `serve(router, { publicDir: false })`.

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

## Sample routes

| Method | Path | Response |
|--------|------|----------|
| GET | `/` | Home + recent posts |
| GET | `/posts` | Post index |
| GET | `/posts/:slug` | Single post |
| GET | `/about` | About |
| GET | `/api/posts` | JSON collection |
| GET | `/api/posts/:slug` | JSON item |
| * | unmatched | Layout-aware 404 |

## Project shapes (site / SPA / Electron)

Rivet is one core; the UI shell depends on what you’re building:

| Shape | When | UI |
|-------|------|-----|
| **Site** (this repo) | Content, pages, simple tools | Templates + `public/` |
| **API + SPA** | Interactive web apps | Vite + Solid/React in `client/`; Rivet serves `/api` + static |
| **Electron** | Desktop | Same as SPA in the renderer; Rivet on loopback or later in-process |

Do **not** put React/Solid/Electron inside `src/core/`. Conventions, trees, and choose-one guidance: **[docs/project-shapes.md](docs/project-shapes.md)**.

## What this is not

Not Next.js, Remix, SvelteKit, or Laravel. The value is the small owned core. No middleware theater, no ORM by default, no “framework features” added in the abstract.

## Extending Rivet

Prefer a small, explicit helper over a new abstraction layer. Keep `src/core/` genuinely small. Project-specific code belongs in `app.ts`, `views/`, `content/`, or later project folders — not absorbed into core.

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
