import { timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";

const BEARER_PREFIX = "Bearer ";

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function authMiddleware(token: string): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.path === "/api/health") return next();

    const header = c.req.header("authorization") ?? "";
    const provided = header.startsWith(BEARER_PREFIX)
      ? header.slice(BEARER_PREFIX.length)
      : "";

    if (!tokenMatches(provided, token)) {
      return c.json({ error: "unauthorized" }, 401);
    }
    return next();
  };
}
