# Rivet project shapes

Same **core**. Different **shells**. Pick the shape that matches what you’re building.

There are **no separate example apps in this repo** — this document is the how-to. The default tree in the repo is a **site** (blog/marketing). Copy `src/core/` into a new project and follow the shape below.

**Do not** put React, Solid, Vue, Vite, or Electron inside `src/core/`.

---

## Shared mental model

```
Request
  → Static file from publicDir? (GET/HEAD)
  → Router (method + path) → handler → html | json | text | redirect
  → optional spaFallback on 404 (web-app)
  → Response
```

| Piece | Always Rivet | Never Rivet core |
|-------|----------------|------------------|
| Router, `serve`, `html` / `json` | Yes | — |
| File content, templates, layouts | When the site needs them | Not required for pure API |
| React / Solid / Vue | — | Client (or Electron renderer) |
| Electron main process | — | Separate process; may *call* Rivet |

**Rule:** UI library is a project choice. Rivet stays the owned server/runtime.

**Copying core:** Vendoring `src/core/` is intentional. Check `RIVET_CORE_VERSION` (exported from core) when upgrading a copy from upstream.

---

## Choosing quickly

```
Mostly pages and content?              → site
Ship as static HTML (CDN, no Node)?  → site-static
JSON only, no UI?                    → api
Rich client UI (Solid/React/…)?      → web-app
Desktop window / OS APIs?            → electron
Marketing + app on one origin?       → hybrid (site routes + web-app under /app|/api)
```

---

## 1. site — marketing, blog, portfolio

**Use when:** multi-page HTML, content files, light interactivity in `public/`.

### Tree

```
my-site/
  src/
    core/           ← copy from Rivet
    app.ts          ← routes + handlers
    views/
      layouts/
      …
  content/          ← markdown / JSON collections
  public/           ← css, images, light JS
  package.json
```

### How to think about it

- Routes and domain logic in `app.ts`.
- Presentation = mustache templates + CSS.
- Content = `getContent` / `getCollection` under `content/`.
- One process: `tsx watch src/app.ts`.

### Handler style

```ts
import { Router, serve, html, page, getContent, getCollection } from "./core/index.ts";

const router = new Router();

router.get("/", async () =>
  html(await page("home/index", { title: "Home", posts: await getCollection("posts") }))
);

router.get("/posts/:slug", async (req) => {
  const post = await getContent("posts", req.params.slug);
  if (!post) {
    return html(await page("errors/404", { title: "Not found", heading: "Not found" }), 404);
  }
  return html(await page("posts/show", { title: post.title, post }));
});

router.notFound(async () =>
  html(await page("errors/404", { title: "Not found", heading: "Not found" }), 404)
);

serve(router, { port: Number(process.env.PORT) || 3000 });
```

### Data flow

```
Browser → Rivet → page(view + layout) → HTML
                ↘ optional json() for small feeds
```

This repo’s sample `app.ts` is a **site**.

---

## 2. site-static — mostly statically rendered

**Use when:** same as **site**, but you want files on disk for a CDN or static host (no Node in production).

### How it works

1. Develop as a normal **site** (`npm run dev` → request-time HTML).
2. Add a small **export script** that builds a list of pages and calls `exportStatic`.
3. Deploy the `dist/` folder.

Rivet does **not** crawl routes for you. You list slugs (from `getCollection` or a hardcoded list) and render each page once.

### Export script sketch

```ts
// scripts/export.ts — run with: npx tsx scripts/export.ts
import { page, getCollection, getContent, exportStatic } from "../src/core/index.ts";

const posts = await getCollection("posts");

const pages = [
  { path: "/", html: await page("home/index", { title: "Home", posts }) },
  { path: "/about", html: await page("about/index", { title: "About" }) },
  ...await Promise.all(
    posts.map(async (post) => ({
      path: `/posts/${post.slug}`,
      html: await page("posts/show", { title: post.title, post }),
    }))
  ),
];

await exportStatic({ pages, outDir: "dist", publicDir: "public" });
console.log(`Wrote ${pages.length} pages → dist/`);
```

### Path mapping

| URL path | File |
|----------|------|
| `/` | `dist/index.html` |
| `/about` | `dist/about/index.html` |
| `/posts/hello` | `dist/posts/hello/index.html` |

`exportStatic` also copies `public/` into `dist/` (unless `publicDir: false`).

### Not in scope

ISR, edge revalidation, image CDNs, on-demand rebuild APIs. If content changes often, prefer live **site** or regenerate `dist` in CI.

---

## 3. api — pure JSON

**Use when:** backends, webhooks, mobile clients, or a headless service. No HTML views required.

### Tree

```
my-api/
  src/
    core/
    app.ts          ← only json() / text() handlers
  package.json
  # no views/, content/, or public/ required
```

### How to think about it

- Disable static serving: `serve(router, { publicDir: false })`.
- Use full REST verbs: `get` / `post` / `put` / `patch` / `delete`.
- Validate `req.body` yourself (invalid JSON already returns **400** `{ error: "Invalid JSON body" }`).
- Prefer JSON 404 via `router.notFound(() => json({ error: "Not found" }, 404))`.

### Handler style

```ts
import { Router, serve, json } from "./core/index.ts";

const router = new Router();
const items = new Map<string, { id: string; title: string }>();

router.get("/", () =>
  json({ name: "my-api", endpoints: ["GET /api/items", "POST /api/items", "…"] })
);

router.get("/api/items", () => json({ items: [...items.values()] }));

router.post("/api/items", (req) => {
  const body = req.body as { title?: string } | undefined;
  if (!body?.title?.trim()) return json({ error: "title required" }, 400);
  const id = crypto.randomUUID();
  const item = { id, title: body.title.trim() };
  items.set(id, item);
  return json(item, 201);
});

router.patch("/api/items/:id", (req) => {
  const existing = items.get(req.params.id);
  if (!existing) return json({ error: "Not found" }, 404);
  const body = req.body as { title?: string } | undefined;
  const item = { ...existing, ...body };
  items.set(item.id, item);
  return json(item);
});

router.delete("/api/items/:id", (req) => {
  if (!items.delete(req.params.id)) return json({ error: "Not found" }, 404);
  return json({ ok: true });
});

router.notFound(() => json({ error: "Not found" }, 404));

serve(router, { port: Number(process.env.PORT) || 3000, publicDir: false });
```

### Data flow

```
Client → Rivet handler → json()
```

Persistence is a project choice (memory, files, DB later). Keep models thin and next to `app.ts` until they hurt.

---

## 4. web-app — API + client (Solid / React / …)

**Use when:** interactive UI with client state; Rivet owns data and `/api`; the browser owns screens.

### Tree

```
my-app/
  src/
    core/
    app.ts              ← /api/* (+ optional)
  client/               ← Vite + Solid or React (not Rivet)
    src/
    index.html
    package.json
    vite.config.ts      ← proxy /api → Rivet in dev
  package.json          ← scripts for API + client
```

### How to think about it

| Concern | Where |
|---------|--------|
| Screen routing | Client router |
| API routing | Rivet `app.ts` |
| UI state / components | `client/` |
| Auth cookies / sessions | Rivet (when you add them) |
| File content | Optional `content/` or a DB |

**Dual process in dev is intentional** (not a bug):

- Terminal A: Rivet API — e.g. port `3000`
- Terminal B: Vite — e.g. port `5173`, `server.proxy["/api"] → http://localhost:3000`

Optional template scripts (in *your* package.json, not core):

```json
{
  "scripts": {
    "dev": "tsx watch src/app.ts",
    "dev:client": "npm run dev --prefix client",
    "build:client": "npm run build --prefix client"
  }
}
```

### Prod serve

1. `npm run build:client` → `client/dist`
2. One Rivet process:

```ts
serve(router, {
  port: Number(process.env.PORT) || 3000,
  publicDir: "client/dist",
  spaFallback: "client/dist/index.html", // client routes after API 404s
});
```

- Hashed assets under `/assets/…` are served via `publicDir`.
- Unmatched GET paths (not `/api…`, not `*.ext`) get the SPA shell.
- API handlers should still return JSON 404 for unknown `/api/*` (spaFallback skips `/api` by default; override with `spaFallbackExclude`).

### Handler style

```ts
router.get("/api/todos", async () => json({ todos: list() }));
router.post("/api/todos", async (req) => { /* … */ return json(created, 201); });
router.patch("/api/todos/:id", async (req) => { /* … */ return json(updated); });
router.delete("/api/todos/:id", async (req) => { /* … */ return json({ ok: true }); });

router.notFound((req) => {
  if (req.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
  // non-API 404 → spaFallback can still serve the shell when configured
  return json({ error: "Not found" }, 404);
});
```

### What not to do

- Import React/Solid into `src/core/`.
- Server-render components from Rivet (no isomorphic component goal).
- Hide the split behind a core “mode” flag.

### CORS

Prefer the Vite **proxy** in dev so the browser stays same-origin to Vite. In prod, same origin via one Rivet process. Avoid a global CORS middleware in core unless a real project forces it.

---

## 5. electron — desktop

**Use when:** a window, menus, or OS integration; UI can still be the same as **web-app**.

### Tree

```
my-desktop/
  src/
    core/
    app.ts              ← HTTP API (recommended)
  electron/
    main.ts             ← BrowserWindow, start Rivet, menus
    preload.ts          ← tight bridge if using IPC
  client/               ← renderer (Vite + UI lib)
  package.json
```

### Recommended wiring (loopback HTTP)

1. Electron **main** starts Rivet: `serve(router, { port: 17321, publicDir: false })` (or serve built client).
2. Renderer `fetch("http://127.0.0.1:17321/api/...")` — same as **web-app**.
3. Load the UI from Vite dev URL in development, or `loadFile` / load built assets in production.

This keeps one mental model: **handlers are just HTTP**. In-process calls later are an optimization, not the default.

### What not to do

- Treat Electron as a Rivet “view engine.”
- Put `BrowserWindow` or IPC frameworks in `src/core/`.
- Force one desktop toolkit into the core for all apps.

---

## 6. hybrid — site + web-app on one origin

Normal and encouraged.

- Marketing routes: `page()` + layouts.
- App: SPA under `/app` with `publicDir` / `spaFallback`, and `/api/*` as JSON.
- Same `Router`, same process in production.

Example sketch:

```ts
// pages
router.get("/", async () => html(await page("marketing/home", { title: "Home" })));
// api
router.get("/api/me", async (req) => json({ /* … */ }));
// spa: publicDir + spaFallback for /app/*
serve(router, {
  publicDir: "client/dist",
  spaFallback: "client/dist/index.html",
});
```

You may want `spaFallbackExclude: ["/api"]` (default) and only use client routes under `/app/...` so marketing HTML routes still win when registered explicitly.

---

## Side-by-side

| | **site** | **site-static** | **api** | **web-app** | **electron** |
|--|----------|-----------------|---------|-------------|--------------|
| **Rivet core** | Yes | Yes | Yes | Yes | Yes |
| **Templates** | Primary | Primary (at export) | No | Rare | Rare |
| **Client framework** | No | No | No | Yes | Yes (renderer) |
| **Primary output** | HTML | Files in `dist/` | JSON | JSON + SPA shell | JSON (+ window) |
| **Dev processes** | 1 | 1 (+ export script) | 1 | 2 (API + Vite) | Electron + API (+ Vite) |
| **Core helpers** | `page`, content | + `exportStatic` | `json`, `publicDir: false` | + `spaFallback` | same as api/web-app |

---

## What stays out of core (on purpose)

- React / Solid / Vue as engines  
- Electron APIs  
- Vite as a Rivet plugin  
- Isomorphic / universal UI components (SSR + hydrate the same tree)  
- “View mode” config (`site` \| `spa` \| `electron`)  
- Metaframework file routing and adapter matrices  

Ease comes from **this document + a small core**, not from shipping a second framework inside Rivet.

---

## Bootstrap checklist (docs-only)

**site**  
Copy core → routes in `app.ts` → views + content + `public/` → `npm run dev`.

**site-static**  
Start from **site** → list pages → `exportStatic({ pages })` → host `dist/`.

**api**  
Copy core → JSON routes → `serve(router, { publicDir: false })`.

**web-app**  
Copy core → `/api/*` → Vite client with `/api` proxy → prod: `publicDir` + `spaFallback`.

**electron**  
**web-app** client as renderer → main starts Rivet on loopback → keep OS code out of core.

---

## One-sentence summary

**Rivet is the small owned server core; site, static export, API, web-app, and Electron are project shells you assemble around it — documented here, not baked into core as alternate frameworks.**
