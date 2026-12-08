export interface PairingPayload {
  baseUrl: string;
  token: string;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function parsePairingPayload(raw: string): PairingPayload | null {
  const text = raw.trim();
  if (!text) return null;

  try {
    const data = JSON.parse(text) as unknown;
    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      const url = asString(record.url) ?? asString(record.baseUrl);
      if (url) {
        return { baseUrl: url, token: asString(record.token) ?? "" };
      }
    }
  } catch {
    // Not JSON; fall through to a plain URL.
  }

  if (/^https?:\/\//i.test(text)) {
    return { baseUrl: text, token: "" };
  }

  return null;
}
