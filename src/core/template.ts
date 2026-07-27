import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Very small mustache-style renderer.
 * Supports:
 *   {{key}}           – escaped
 *   {{{key}}}         – raw
 *   {{#section}}...{{/section}}  – truthy / array loops
 *   {{^section}}...{{/section}}  – inverted
 */
export function render(template: string, data: Record<string, any> = {}): string {
  // inverted sections {{^key}}...{{/key}}
  template = template.replace(
    /\{\{\^([\w.]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
    (_, key, content) => {
      const val = get(data, key);
      return !val || (Array.isArray(val) && val.length === 0) ? content : "";
    }
  );

  // sections {{#key}}...{{/key}}
  template = template.replace(
    /\{\{#([\w.]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
    (_, key, content) => {
      const val = get(data, key);
      if (Array.isArray(val)) {
        return val
          .map((item) => {
            // objects merge fields; primitives (e.g. tag strings) only set "."
            if (item !== null && typeof item === "object" && !Array.isArray(item)) {
              return render(content, { ...data, ...item, ".": item });
            }
            return render(content, { ...data, ".": item });
          })
          .join("");
      }
      if (val && typeof val === "object") {
        return render(content, { ...data, ...val });
      }
      return val ? render(content, data) : "";
    }
  );

  // raw {{{key}}}
  template = template.replace(/\{\{\{([\w.]+)\}\}\}/g, (_, key) => {
    const val = get(data, key);
    return val == null ? "" : String(val);
  });

  // escaped {{key}}
  template = template.replace(/\{\{([\w.]+)\}\}/g, (_, key) => {
    const val = get(data, key);
    return val == null ? "" : escape(String(val));
  });

  return template;
}

function get(obj: any, path: string) {
  // current item in a list (mustache {{.}})
  if (path === ".") return obj["."];
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function escape(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Load a template file and render it */
export async function view(
  name: string,
  data: Record<string, any> = {},
  viewsDir = "src/views"
): Promise<string> {
  const file = name.endsWith(".html") ? name : `${name}.html`;
  const path = join(process.cwd(), viewsDir, file);
  const template = await readFile(path, "utf-8");
  return render(template, data);
}
