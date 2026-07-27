---
title: Hello World
date: 2026-07-20
tags: [intro, framework]
---

This is the body of the post.

It can be **markdown** — headings, lists, `code`, and [links](/about) work.

## Why Rivet

- Small core you can read in one sitting
- HTML and JSON from the same handler style
- File-based content, no ORM required

```ts
router.get("/posts/:slug", async (req) => {
  const post = await getContent("posts", req.params.slug);
  return html(await page("posts/show", { post }));
});
```
