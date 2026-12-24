import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname, sep } from "node:path";
import type { Response } from "./types.ts";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json",
};

/**
 * Resolve a URL pathname to a file under publicDir.
 * Supports both /css/main.css and /public/css/main.css → public/css/main.css.
 * Returns null if missing or outside the public root (path-traversal safe).
 */
export async function tryStatic(
  pathname: string,
  publicDir = "public"
): Promise<Response | null> {
  let rel: string;
  try {
    rel = decodeURIComponent(pathname.split("?")[0]);
  } catch {
    // Malformed escape such as /%E0%A4%A. Not a file; let the router 404 it.
    return null;
  }
  if (rel.startsWith("/public/")) rel = rel.slice("/public".length);
  if (rel.includes("\0")) return null;

  const root = join(process.cwd(), publicDir);
  const candidate = normalize(join(root, rel));
  if (candidate !== root && !candidate.startsWith(root + sep)) return null;

  try {
    const info = await stat(candidate);
    if (!info.isFile()) return null;

    const body = await readFile(candidate);
    const type = MIME[extname(candidate).toLowerCase()] || "application/octet-stream";

    return {
      status: 200,
      headers: {
        "Content-Type": type,
        "Content-Length": String(body.byteLength),
      },
      body,
    };
  } catch {
    return null;
  }
}
