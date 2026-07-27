import type { Response } from "./types.ts";

export function html(body: string, status = 200): Response {
  return {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body,
  };
}

export function json(data: unknown, status = 200): Response {
  return {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(data),
  };
}

export function text(body: string, status = 200): Response {
  return {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
    body,
  };
}

export function redirect(location: string, status = 302): Response {
  return {
    status,
    headers: { Location: location },
    body: null,
  };
}
