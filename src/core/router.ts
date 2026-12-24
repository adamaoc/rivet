import type { Handler, Method, Request, Response } from "./types.ts";

type Route = {
  method: Method;
  pattern: RegExp;
  paramNames: string[];
  handler: Handler;
};

export class Router {
  private routes: Route[] = [];
  private notFoundHandler?: Handler;

  get(path: string, handler: Handler) {
    this.add("GET", path, handler);
  }

  post(path: string, handler: Handler) {
    this.add("POST", path, handler);
  }

  put(path: string, handler: Handler) {
    this.add("PUT", path, handler);
  }

  patch(path: string, handler: Handler) {
    this.add("PATCH", path, handler);
  }

  delete(path: string, handler: Handler) {
    this.add("DELETE", path, handler);
  }

  /** Optional handler for unmatched routes (default: plain-text 404). */
  notFound(handler: Handler) {
    this.notFoundHandler = handler;
  }

  private add(method: Method, path: string, handler: Handler) {
    const paramNames: string[] = [];
    const pattern = path
      .replace(/:([a-zA-Z]+)/g, (_, name) => {
        paramNames.push(name);
        return "([^/]+)";
      })
      .replace(/\*/g, ".*");

    this.routes.push({
      method,
      pattern: new RegExp(`^${pattern}$`),
      paramNames,
      handler,
    });
  }

  async handle(req: Request): Promise<Response> {
    // HEAD runs the GET route; the server leaves the body out.
    const method = req.method === "HEAD" ? "GET" : req.method;

    for (const route of this.routes) {
      if (route.method !== method) continue;

      const match = req.pathname.match(route.pattern);
      if (!match) continue;

      const params: Record<string, string> = {};
      route.paramNames.forEach((name, i) => {
        params[name] = match[i + 1];
      });

      return route.handler({ ...req, params });
    }

    if (this.notFoundHandler) {
      return this.notFoundHandler(req);
    }

    return {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: "Not Found",
    };
  }
}
