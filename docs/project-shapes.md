# Rivet project shapes

Same core. Different shells. Pick the shape that matches what you’re building — do **not** put React/Solid/Electron inside `src/core/`.

## Shared mental model

```
Request
  → Static file from public/ (or client build output)?
  → Router (method + path)
  → Handler → content / view / json / redirect
  → Response
```

| Piece | Always Rivet | Never Rivet core |
|-------|----------------|------------------|
| Router, `serve`, `html` / `json` | Yes | — |
| File content, templates, layouts | When the site needs them | Not required for pure API |
| React / Solid / Vue | — | Client (or Electron renderer) |
| Electron main process | — | Separate process; may *call* Rivet |

**Rule:** UI library is a project choice. Rivet stays the owned server/runtime.

---

## Shape A — Site (default)

**Use when:** content sites, blogs, marketing pages, simple tools, mostly server-rendered HTML.

### Tree

```
rivet-site/
  src/
    core/              ← owned runtime
    app.ts             ← routes + handlers
    views/
      layouts/
      home/
      posts/
      errors/
  content/             ← markdown / JSON collections
  public/              ← css, images, light JS
  package.json
```

### Handler style

```ts
router.get("/posts/:slug", async (req) => {
  const post = await getContent("posts", req.params.slug);
  if (!post) return html(await page("errors/404", { … }), 404);
  return html(await page("posts/show", { title: post.title, post }));
});

router.get("/api/posts", async () => json(await getCollection("posts")));
```

### Data flow

```
Browser → Rivet → page(view + layout) → HTML
                ↘ json() for small API bits if needed
```

### Conventions

- Routes and domain logic in `app.ts` (split only when it hurts).
- Presentation = HTML templates + CSS in `public/`.
- Interactivity = small scripts in `public/`, not a SPA framework.
- This is the shape of the current repo.

---

## Shape B — API + SPA

**Use when:** interactive web apps (dashboards, tools with rich client state). Server owns data and auth seams; client owns UI.

### Tree

```
rivet-app/
  src/
    core/              ← same owned runtime
    app.ts             ← mostly /api/* (+ optional shell route)
  client/              ← Vite + Solid or React (not Rivet)
    src/
    index.html
    package.json       ← or monorepo workspace
  public/              ← optional shared static; or serve client/dist
  content/             ← optional; only if the app still wants files
  package.json         ← scripts: dev server + client dev/build
```

### Handler style

```ts
// API — Rivet
router.get("/api/posts", async () => json(await getCollection("posts")));
router.post("/api/posts", async (req) => { /* … */ return json(created, 201); });

// SPA shell: after APIs, fall back to index.html for client routes
// (add only when you need it — small helper or explicit routes)
router.get("/", () => /* send client/dist/index.html or redirect */);
```

Serve the built client as static files (point `publicDir` at `client/dist`, or copy build → `public/`).

### Data flow

```
Browser (Solid/React)
  → fetch /api/...  → Rivet handlers → json()
  → assets          → static from client/dist
```

### Conventions

| Concern | Where |
|---------|--------|
| URL routing (app screens) | Client router |
| URL routing (API) | Rivet `app.ts` |
| Auth session / cookies | Rivet (later, when needed) |
| UI state, forms, components | Client |
| File content | Rivet `content/` *or* DB — project choice |

### Dev workflow (sketch)

- Terminal A: `npm run dev` — Rivet on `:3000`
- Terminal B: Vite client on `:5173` with proxy `/api` → `:3000`
- Prod: build client → static dir; one Rivet process serves API + assets

### What not to do

- Import React/Solid into `src/core/`.
- Server-render components from Rivet unless a real project forces a thin, explicit path later.
- Hide the split behind a “mode” flag.

---

## Shape C — Electron

**Use when:** desktop app; UI is still component-based; backend may be local HTTP or in-process calls later.

### Tree

```
rivet-desktop/
  src/
    core/              ← shared runtime / domain (optional but nice)
    app.ts             ← HTTP API if renderer talks over localhost
  electron/
    main.ts            ← window, menus, OS integration
    preload.ts         ← tight bridge if you use IPC
  client/              ← renderer UI (Solid/React + Vite)
  content/             ← optional local content
  package.json
```

### Two wiring options

**C1 — Local Rivet HTTP (simplest mental model)**  
Electron main starts Rivet (`serve(router, port)` on loopback). Renderer `fetch("http://127.0.0.1:PORT/api/...")`. Same as Shape B, inside a window.

**C2 — In-process handlers (later optimization)**  
Main or a utility process imports handler functions directly (no HTTP). Only worth it when a real app cares about that hop. Still keep handlers as plain functions so both paths stay possible.

### Data flow (C1)

```
Electron main → starts Rivet on 127.0.0.1
Renderer (Solid/React) → fetch /api → Rivet → json()
```

### Conventions

| Concern | Where |
|---------|--------|
| Window lifecycle, native menus | `electron/main` |
| UI | `client/` |
| App logic / files / future DB | Rivet handlers or modules next to core |
| Secrets / filesystem with privilege | Main or Rivet — not loose renderer code |

### What not to do

- Treat Electron as a Rivet “view engine.”
- Put `BrowserWindow` code in `src/core/`.
- Force one IPC framework into the core “for all desktop apps.”

---

## Side-by-side

| | **A · Site** | **B · API + SPA** | **C · Electron** |
|--|--------------|-------------------|------------------|
| **Rivet core** | Yes | Yes | Yes (shared) |
| **Templates / layouts** | Primary UI | Optional (emails, rare pages) | Rare |
| **`public/` static** | CSS, images, light JS | Client build output | Via Vite/Electron load |
| **Client framework** | No | Yes (`client/`) | Yes (`client/` renderer) |
| **Primary response** | `html()` + `page()` | `json()` + static shell | `json()` (+ local server or IPC) |
| **Content files** | First-class | Optional | Optional |
| **Good for** | Posts, portfolios, small tools | Interactive web apps | Desktop apps |

---

## Choosing quickly

```
Mostly pages and content?           → A (Site)
Rich UI state in the browser?       → B (API + SPA)
Needs a desktop window / OS APIs?   → C (Electron)
Bits of both (marketing + app)?     → A for marketing routes
                                      + B under /app and /api
```

Hybrid is normal: same `Router`, some routes `page()`, some `json()`, static SPA under `/app`.

---

## What stays out of core (on purpose)

- React / Solid / Vue as engines  
- Electron APIs  
- Vite plugin pipeline  
- “View mode” config (`site` | `spa` | `electron`)  
- Hydration / meta-framework routing  

If the same SPA-fallback or `client/dist` serving shows up in several real projects, add a **small explicit helper** then — not a mode matrix.

### Possible future helpers (only when repeated pain)

```ts
// Illustrative — do not add until a project needs them twice
serve(router, { publicDir: "client/dist" });
// spaFallback("client/dist/index.html") for unmatched GET routes
```

---

## Bootstrap checklist per shape

**A — Site (this repo)**  
`npm run dev` → routes in `app.ts` → views + content + `public/`.

**B — API + SPA**  
1. Copy/share `src/core`  
2. Slim `app.ts` to `/api/*`  
3. Scaffold `client/` with Vite + one UI lib  
4. Proxy `/api` in dev; ship `client/dist` as static in prod  

**C — Electron**  
1. Shape B client as renderer  
2. `electron/main` opens window + starts Rivet on loopback (C1)  
3. Keep OS concerns out of Rivet core  

---

## One-sentence summary

**Rivet is the small owned server core; site templates, SPA clients, and Electron are project shells that sit around it — not alternate frameworks baked into it.**
