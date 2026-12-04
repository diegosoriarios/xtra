import { generateDigest } from "./index.js";

const limitArg = process.argv.indexOf("--limit");
const limit =
  limitArg >= 0 ? Number(process.argv[limitArg + 1]) || 20 : 20;

const result = generateDigest({ limit });
console.log(JSON.stringify(result, null, 2));
