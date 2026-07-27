import { readdir, readFile } from "node:fs/promises";
import { join, extname, basename } from "node:path";
import { markdown } from "./markdown.ts";

export interface ContentItem {
  slug: string;
  /** Rendered HTML for .md files; raw string for other bodies. */
  body: string;
  /** Original source before markdown render (when applicable). */
  raw?: string;
  [key: string]: unknown;
}

/**
 * Very small frontmatter parser.
 * Expects:
 * ---
 * title: Hello
 * date: 2026-01-01
 * tags: [intro, framework]
 * draft: false
 * ---
 * Markdown body here
 */
function parseFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  if (!raw.startsWith("---")) return { data: {}, body: raw };

  const end = raw.indexOf("---", 3);
  if (end === -1) return { data: {}, body: raw };

  const fm = raw.slice(3, end).trim();
  const body = raw.slice(end + 3).trim();
  const data: Record<string, unknown> = {};

  for (const line of fm.split("\n")) {
    const match = line.match(/^(\w[\w-]*)\s*:\s*(.*)$/);
    if (match) {
      data[match[1]] = coerce(match[2].trim());
    }
  }

  return { data, body };
}

/** Coerce scalars, quoted strings, and simple [a, b] lists. */
function coerce(value: string): unknown {
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "null") return null;

  // quoted string
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  // [a, b, c] or ["a", "b"]
  if (value.startsWith("[") && value.endsWith("]")) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((part) => {
      const p = part.trim();
      if (
        (p.startsWith('"') && p.endsWith('"')) ||
        (p.startsWith("'") && p.endsWith("'"))
      ) {
        return p.slice(1, -1);
      }
      if (p === "true") return true;
      if (p === "false") return false;
      if (/^-?\d+(\.\d+)?$/.test(p)) return Number(p);
      return p;
    });
  }

  if (/^-?\d+$/.test(value)) return Number(value);
  if (/^-?\d+\.\d+$/.test(value)) return Number(value);

  return value;
}

/** Load one content file by slug */
export async function getContent(
  collection: string,
  slug: string,
  contentDir = "content"
): Promise<ContentItem | null> {
  const base = join(process.cwd(), contentDir, collection);
  // try .md then .json
  for (const ext of [".md", ".json"]) {
    try {
      const fileRaw = await readFile(join(base, slug + ext), "utf-8");
      if (ext === ".json") {
        const data = JSON.parse(fileRaw) as Record<string, unknown>;
        const body = typeof data.body === "string" ? data.body : "";
        return { slug, body, ...data };
      }
      const { data, body: rawBody } = parseFrontmatter(fileRaw);
      return {
        slug,
        raw: rawBody,
        body: markdown(rawBody),
        ...data,
      };
    } catch {
      // try next extension
    }
  }
  return null;
}

/** Load all items in a collection (sorted by date desc if present) */
export async function getCollection(
  collection: string,
  contentDir = "content"
): Promise<ContentItem[]> {
  const dir = join(process.cwd(), contentDir, collection);
  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }

  const items: ContentItem[] = [];

  for (const file of files) {
    const ext = extname(file);
    if (ext !== ".md" && ext !== ".json") continue;

    const slug = basename(file, ext);
    const item = await getContent(collection, slug, contentDir);
    if (item) items.push(item);
  }

  // sort by date if available
  items.sort((a, b) => {
    const da = a.date ? new Date(String(a.date)).getTime() : 0;
    const db = b.date ? new Date(String(b.date)).getTime() : 0;
    return db - da;
  });

  return items;
}
