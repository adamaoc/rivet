import { view, render } from "./template.ts";
import { join } from "node:path";
import { readFile } from "node:fs/promises";

/**
 * Render a page inside a layout.
 *
 * layoutName  → src/views/layouts/{name}.html
 * content     → already-rendered HTML string (or a view name)
 * data        → extra data available to the layout
 */
export async function layout(
  layoutName: string,
  content: string,
  data: Record<string, any> = {},
  viewsDir = "src/views"
): Promise<string> {
  const layoutPath = join(process.cwd(), viewsDir, "layouts", `${layoutName}.html`);
  const layoutTemplate = await readFile(layoutPath, "utf-8");

  return render(layoutTemplate, {
    ...data,
    content, // the inner page HTML
  });
}

/**
 * Convenience: render a view and wrap it in a layout in one call.
 */
export async function page(
  viewName: string,
  data: Record<string, any> = {},
  layoutName = "main",
  viewsDir = "src/views"
): Promise<string> {
  const body = await view(viewName, data, viewsDir);
  return layout(layoutName, body, data, viewsDir);
}
