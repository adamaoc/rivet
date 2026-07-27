import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { URL } from "node:url";
import type { Router } from "./router.ts";
import type { Request, Method, Response } from "./types.ts";
import { tryStatic } from "./static.ts";

export type ServeOptions = {
  port?: number;
  /** Directory for static assets (default: "public"). Set false to disable. */
  publicDir?: string | false;
};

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
      return raw;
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
  nodeRes.end(res.body);
}

/**
 * Start the HTTP server.
 * `serve(router)` or `serve(router, 3000)` or `serve(router, { port, publicDir })`.
 * Port defaults to process.env.PORT or 3000.
 */
export function serve(router: Router, options: number | ServeOptions = {}) {
  const opts: ServeOptions = typeof options === "number" ? { port: options } : options;
  const port = opts.port ?? (Number(process.env.PORT) || 3000);
  const publicDir = opts.publicDir === false ? null : (opts.publicDir ?? "public");

  const server = createServer(async (nodeReq: IncomingMessage, nodeRes: ServerResponse) => {
    const url = new URL(nodeReq.url || "/", `http://${nodeReq.headers.host}`);
    const method = (nodeReq.method || "GET").toUpperCase() as Method;

    // Static assets first (GET/HEAD only)
    if (publicDir && (method === "GET" || method === "HEAD")) {
      const file = await tryStatic(url.pathname, publicDir);
      if (file) {
        if (method === "HEAD") {
          write(nodeRes, { ...file, body: null });
        } else {
          write(nodeRes, file);
        }
        return;
      }
    }

    const req: Request = {
      method,
      url: url.href,
      pathname: url.pathname,
      params: {},
      query: Object.fromEntries(url.searchParams),
      headers: new Headers(nodeReq.headers as Record<string, string>),
      body: method === "GET" || method === "DELETE" || method === "HEAD" ? undefined : await parseBody(nodeReq),
    };

    try {
      const res = await router.handle(req);
      write(nodeRes, res);
    } catch (err) {
      console.error(err);
      nodeRes.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      nodeRes.end("Internal Server Error");
    }
  });

  server.listen(port, () => {
    console.log(`→ http://localhost:${port}`);
  });

  return server;
}
