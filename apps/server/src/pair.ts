import { networkInterfaces } from "node:os";
import qrcode from "qrcode-terminal";
import { resolveApiToken } from "./token.js";

function lanAddresses(): string[] {
  const addresses: string[] = [];
  for (const nets of Object.values(networkInterfaces())) {
    for (const net of nets ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        addresses.push(net.address);
      }
    }
  }
  return addresses;
}

const token = resolveApiToken();
if (!token) {
  console.error(
    "No API token found. Run `pnpm api:token` first, or set XTRA_API_TOKEN.",
  );
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3001);
const addresses = lanAddresses();
const host = addresses[0] ?? "127.0.0.1";
const url = `http://${host}:${port}`;

console.log("Scan this QR code in the Xtra mobile app:\n");
qrcode.generate(JSON.stringify({ url, token }), { small: true });
console.log(`\nURL:   ${url}`);
console.log(`Token: ${token}`);

if (addresses.length > 1) {
  console.log("\nOther addresses:");
  for (const address of addresses) {
    console.log(`  http://${address}:${port}`);
  }
}

console.log("\nStart the server with HOST=0.0.0.0 so the phone can reach it.");
