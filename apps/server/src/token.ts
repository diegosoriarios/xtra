import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const tokenPath = resolve(
  import.meta.dirname,
  "../../../data/api-token",
);

export function resolveApiToken(): string | null {
  const fromEnv = process.env.XTRA_API_TOKEN?.trim();
  if (fromEnv) return fromEnv;

  if (!existsSync(tokenPath)) return null;
  const token = readFileSync(tokenPath, "utf8").trim();
  return token.length > 0 ? token : null;
}
