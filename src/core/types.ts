export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export interface Request {
  method: Method;
  url: string;
  pathname: string;
  params: Record<string, string>;
  query: Record<string, string>;
  body?: unknown;
  headers: Headers;
}

export interface Response {
  status: number;
  headers: Record<string, string>;
  body: string | Uint8Array | null;
}

export type Handler = (req: Request) => Promise<Response> | Response;
