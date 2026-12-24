import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { URL } from "node:url";
import type { Router } from "./router.ts";
import type { Request, Method, Response } from "./types.ts";
import { tryStatic } from "./static.ts";
import { json } from "./response.ts";

export type ServeOptions = {
  port?: number;
  /** Directory for static assets (default: "public"). Set false to disable. */
  publicDir?: string | false;
  /**
   * Path to an HTML shell (relative to cwd), e.g. `client/dist/index.html`.
   * On GET/HEAD, after static miss + router 404, serve this file with status 200
   * so client-side routers can handle the path. Skips `/api` and asset-like paths
   * (last segment contains a `.`).
   */
  spaFallback?: string | false;
  /**
   * Path prefixes that never receive spaFallback (default: `["/api"]`).
   * Match is exact or `prefix + "/" + …`.
   */
  spaFallbackExclude?: string[];
};

class BodyParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BodyParseError";
  }
}

async function parseBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString();
  if (!raw) return undefined;

  const type = req.headers["content-type"] || "";
  if (type.includes("application/json")) {
    try {
      return JSON.parse(raw);
    } catch {
      throw new BodyParseError("Invalid JSON body");
    }
  }
  // form posts (contact forms, etc.)
  if (type.includes("application/x-www-form-urlencoded")) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  return raw;
}

function write(nodeRes: ServerResponse, res: Response) {
  nodeRes.writeHead(res.status, res.headers);
  // HEAD gets the same status and headers as GET, never a body.
  nodeRes.end(nodeRes.req.method === "HEAD" ? null : res.body);
}

function isExcludedPath(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/** Paths that look like static assets should not fall back to the SPA shell. */
function looksLikeAsset(pathname: string): boolean {
  const last = pathname.split("/").pop() || "";
  return last.includes(".");
}

async function trySpaFallback(
  pathname: string,
  spaFallback: string,
  exclude: string[]
): Promise<Response | null> {
  if (isExcludedPath(pathname, exclude) || looksLikeAsset(pathname)) {
    return null;
  }
  try {
    const body = await readFile(join(process.cwd(), spaFallback));
    return {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": String(body.byteLength),
      },
      body,
    };
  } catch {
    return null;
  }
}

/**
 * Start the HTTP server.
 * `serve(router)` or `serve(router, 3000)` or `serve(router, { port, publicDir, spaFallback })`.
 * Port defaults to process.env.PORT or 3000.
 */
export function serve(router: Router, options: number | ServeOptions = {}) {
  const opts: ServeOptions = typeof options === "number" ? { port: options } : options;
  const port = opts.port ?? (Number(process.env.PORT) || 3000);
  const publicDir = opts.publicDir === false ? null : (opts.publicDir ?? "public");
  const spaFallback =
    opts.spaFallback === false || opts.spaFallback === undefined
      ? null
      : opts.spaFallback;
  const spaExclude = opts.spaFallbackExclude ?? ["/api"];

  const handle = async (nodeReq: IncomingMessage, nodeRes: ServerResponse) => {
    let url: URL;
    try {
      url = new URL(nodeReq.url || "/", `http://${nodeReq.headers.host}`);
    } catch {
      write(nodeRes, json({ error: "Bad request" }, 400));
      return;
    }
    const method = (nodeReq.method || "GET").toUpperCase() as Method;

    // Static assets first (GET/HEAD only)
    if (publicDir && (method === "GET" || method === "HEAD")) {
      const file = await tryStatic(url.pathname, publicDir);
      if (file) {
        write(nodeRes, file);
        return;
      }
    }

    let body: unknown;
    if (method === "GET" || method === "DELETE" || method === "HEAD") {
      body = undefined;
    } else {
      try {
        body = await parseBody(nodeReq);
      } catch (err) {
        if (err instanceof BodyParseError) {
          write(nodeRes, json({ error: err.message }, 400));
          return;
        }
        throw err;
      }
    }

    const req: Request = {
      method,
      url: url.href,
      pathname: url.pathname,
      params: {},
      query: Object.fromEntries(url.searchParams),
      headers: new Headers(nodeReq.headers as Record<string, string>),
      body,
    };

    try {
      let res = await router.handle(req);

      // SPA shell for client routes after a 404 (web-app shape)
      if (
        res.status === 404 &&
        spaFallback &&
        (method === "GET" || method === "HEAD")
      ) {
        const shell = await trySpaFallback(url.pathname, spaFallback, spaExclude);
        if (shell) res = shell;
      }

      write(nodeRes, res);
    } catch (err) {
      console.error(err);
      nodeRes.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      nodeRes.end("Internal Server Error");
    }
  };

  // Anything `handle` misses must not become an unhandled rejection: Node
  // exits on those, so one bad request would take the site down.
  const server = createServer((nodeReq, nodeRes) => {
    handle(nodeReq, nodeRes).catch((err) => {
      console.error(err);
      if (nodeRes.headersSent) {
        nodeRes.destroy();
        return;
      }
      nodeRes.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      nodeRes.end("Internal Server Error");
    });
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `Port ${port} is already in use. Set PORT or stop the other process.`
      );
    } else {
      console.error(err);
    }
    process.exit(1);
  });

  server.listen(port, () => {
    console.log(`→ http://localhost:${port}`);
  });

  return server;
}
