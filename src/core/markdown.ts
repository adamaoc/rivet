/**
 * Small markdown → HTML for personal content.
 * Covers common post needs without a dependency:
 *   # headings, **bold**, *italic*, `code`, ```fences```,
 *   links, images, lists, blockquotes, hr, paragraphs.
 * Not a full CommonMark implementation — owned and good enough.
 */
export function markdown(src: string): string {
  if (!src) return "";

  const fences: string[] = [];
  let text = src.replace(/\r\n/g, "\n");

  // fenced code blocks
  text = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const i = fences.length;
    const cls = lang ? ` class="language-${escapeAttr(lang)}"` : "";
    fences.push(`<pre><code${cls}>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
    return `\n\n%%FENCE${i}%%\n\n`;
  });

  const blocks = text.split(/\n{2,}/);
  const out: string[] = [];

  for (const raw of blocks) {
    const block = raw.trim();
    if (!block) continue;

    const fence = block.match(/^%%FENCE(\d+)%%$/);
    if (fence) {
      out.push(fences[Number(fence[1])]);
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(block)) {
      out.push("<hr>");
      continue;
    }

    const heading = block.match(/^(#{1,6})\s+(.+)$/);
    if (heading && !block.includes("\n")) {
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    if (block.startsWith("> ")) {
      const quote = block
        .split("\n")
        .map((l) => l.replace(/^>\s?/, ""))
        .join("\n");
      out.push(`<blockquote>${inline(quote)}</blockquote>`);
      continue;
    }

    const lines = block.split("\n");
    if (lines.every((l) => /^[-*+]\s+/.test(l))) {
      const items = lines
        .map((l) => `<li>${inline(l.replace(/^[-*+]\s+/, ""))}</li>`)
        .join("");
      out.push(`<ul>${items}</ul>`);
      continue;
    }

    if (lines.every((l) => /^\d+\.\s+/.test(l))) {
      const items = lines
        .map((l) => `<li>${inline(l.replace(/^\d+\.\s+/, ""))}</li>`)
        .join("");
      out.push(`<ol>${items}</ol>`);
      continue;
    }

    out.push(`<p>${inline(lines.join("\n")).replace(/\n/g, "<br>\n")}</p>`);
  }

  return out.join("\n");
}

function inline(s: string): string {
  let t = escapeHtml(s);
  // images ![alt](src)
  t = t.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, alt, src, title) =>
      title
        ? `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" title="${escapeAttr(title)}">`
        : `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}">`
  );
  // links [text](href)
  t = t.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, text, href, title) =>
      title
        ? `<a href="${escapeAttr(href)}" title="${escapeAttr(title)}">${text}</a>`
        : `<a href="${escapeAttr(href)}">${text}</a>`
  );
  // bold ** or __
  t = t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/__(.+?)__/g, "<strong>$1</strong>");
  // italic * or _
  t = t.replace(/\*(.+?)\*/g, "<em>$1</em>");
  t = t.replace(/_(.+?)_/g, "<em>$1</em>");
  // inline code
  t = t.replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`);
  return t;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, "&#39;");
}
