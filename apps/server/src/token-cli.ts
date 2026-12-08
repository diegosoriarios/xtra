import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { tokenPath } from "./token.js";

mkdirSync(dirname(tokenPath), { recursive: true });

const token = randomBytes(24).toString("base64url");
writeFileSync(tokenPath, `${token}\n`, { mode: 0o600 });

console.log(token);
console.log(`Saved to ${tokenPath}`);
