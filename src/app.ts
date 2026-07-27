import {
  Router,
  serve,
  html,
  json,
  page,
  getContent,
  getCollection,
} from "./core/index.ts";

const router = new Router();

function site(extra: Record<string, unknown> = {}) {
  return {
    year: new Date().getFullYear(),
    ...extra,
  };
}

async function renderPage(
  viewName: string,
  data: Record<string, unknown>,
  status = 200
) {
  return html(await page(viewName, site(data)), status);
}

// --- Pages ---

router.get("/", async () => {
  const posts = await getCollection("posts");
  return renderPage("home/index", {
    title: "Home",
    heading: "Hello from Rivet",
    tagline: "A tiny explicit TypeScript core for personal projects.",
    posts,
  });
});

router.get("/posts", async () => {
  const posts = await getCollection("posts");
  return renderPage("posts/index", {
    title: "Posts",
    heading: "Posts",
    tagline: "File-based content from content/posts.",
    posts,
  });
});

router.get("/posts/:slug", async (req) => {
  const post = await getContent("posts", req.params.slug);
  if (!post) {
    return renderPage(
      "errors/404",
      {
        title: "Not found",
        heading: "Post not found",
        message: `No post with slug “${req.params.slug}”.`,
      },
      404
    );
  }

  return renderPage("posts/show", {
    title: (post.title as string) ?? post.slug,
    post,
  });
});

router.get("/about", async () => {
  return renderPage("about/index", {
    title: "About",
    heading: "About Rivet",
    tagline: "Owned architecture over framework abstraction.",
  });
});

// --- JSON (same content, different adapter) ---

router.get("/api/posts", async () => {
  return json(await getCollection("posts"));
});

router.get("/api/posts/:slug", async (req) => {
  const post = await getContent("posts", req.params.slug);
  if (!post) return json({ error: "Not found" }, 404);
  return json(post);
});

// --- 404 via layout ---

router.notFound(async () => {
  return renderPage(
    "errors/404",
    {
      title: "Not found",
      heading: "Page not found",
      message: "That route is not defined in app.ts.",
    },
    404
  );
});

const port = Number(process.env.PORT) || 3000;
serve(router, { port });
