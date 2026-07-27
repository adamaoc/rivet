import { mkdir, writeFile, cp, access } from "node:fs/promises";
import { join, dirname } from "node:path";

export type ExportPage = {
  /** URL path, e.g. `/` or `/posts/hello-world` */
  path: string;
  /** Full HTML document string */
  html: string;
};

export type ExportStaticOptions = {
  /** Output directory relative to cwd (default: `dist`) */
  outDir?: string;
  /** Pages to write (caller builds the list — Rivet does not crawl routes) */
  pages: ExportPage[];
  /**
   * Copy this directory’s contents into `outDir` (default: `public`).
   * Set `false` to skip. Missing dir is ignored.
   */
  publicDir?: string | false;
};

/**
 * Write pre-rendered HTML pages (and optional public assets) for static hosting.
 * Use for the **site-static** shape: render with `page()` / `view()` in a script,
 * then call `exportStatic({ pages })`.
 *
 * Pretty paths: `/about` → `dist/about/index.html`, `/` → `dist/index.html`.
 */
export async function exportStatic(options: ExportStaticOptions): Promise<void> {
  const outDir = options.outDir ?? "dist";
  const root = join(process.cwd(), outDir);
  await mkdir(root, { recursive: true });

  for (const page of options.pages) {
    const rel = urlPathToFile(page.path);
    const full = join(root, rel);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, page.html, "utf-8");
  }

  if (options.publicDir === false) return;

  const pub = options.publicDir ?? "public";
  const pubRoot = join(process.cwd(), pub);
  try {
    await access(pubRoot);
    await cp(pubRoot, root, { recursive: true });
  } catch {
    // no public dir — fine
  }
}

/** Map a URL path to a relative file under the export root. */
export function urlPathToFile(urlPath: string): string {
  let p = urlPath.split("?")[0].split("#")[0];
  if (!p.startsWith("/")) p = `/${p}`;
  if (p === "/") return "index.html";
  if (p.endsWith("/")) return `${p.slice(1)}index.html`;
  return `${p.slice(1)}/index.html`;
}
