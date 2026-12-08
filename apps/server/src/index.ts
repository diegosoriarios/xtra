import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { resolveApiToken } from "./token.js";

const port = Number(process.env.PORT ?? 3001);
const hostname = process.env.HOST ?? "127.0.0.1";
const loopback =
  hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1";

const token = loopback
  ? process.env.XTRA_API_TOKEN?.trim() || null
  : resolveApiToken();

if (!loopback && !token) {
  console.warn(
    "Warning: listening on a LAN address without a token. Run `pnpm api:token` to require authentication.",
  );
}

const app = createApp({ token });

serve({ fetch: app.fetch, port, hostname }, (info) => {
  const auth = token ? "auth on" : "auth off";
  console.log(
    `Xtra server listening on http://${hostname}:${info.port} (${auth})`,
  );
});
