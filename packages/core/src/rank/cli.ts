import { embedText } from "../embed/index.js";
import { getTasteVector } from "../profile/index.js";
import {
  averageVector,
  getVectorsByIds,
  type RankedItem,
  rankByFreshness,
  rankByVector,
} from "./index.js";

interface Args {
  query?: string;
  like: number[];
  limit: number;
  json: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { like: [], limit: 15, json: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--query" && next) {
      args.query = next;
      i++;
    } else if (arg === "--like" && next) {
      args.like = next
        .split(",")
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isInteger(value));
      i++;
    } else if (arg === "--limit" && next) {
      args.limit = Math.max(1, Number(next) || 15);
      i++;
    } else if (arg === "--json") {
      args.json = true;
    }
  }
  return args;
}

function print(items: RankedItem[], label: string): void {
  console.log(`\n${label}\n`);
  items.forEach((item, index) => {
    const score = item.score.toFixed(3);
    const tag = item.exploration ? " (explore)" : "";
    console.log(
      `${String(index + 1).padStart(2)}. [${score}] ${item.title}${tag}`,
    );
    console.log(`    ${item.url}`);
  });
}

const args = parseArgs(process.argv.slice(2));

let results: RankedItem[];
let label: string;

if (args.query) {
  const taste = await embedText(args.query);
  results = rankByVector(taste, { limit: args.limit });
  label = `Ranked by similarity to query: "${args.query}"`;
} else if (args.like.length > 0 || process.env.XTRA_LIKE) {
  const seedIds =
    args.like.length > 0
      ? args.like
      : (process.env.XTRA_LIKE ?? "")
          .split(",")
          .map(Number)
          .filter(Number.isInteger);
  const vectors = [...getVectorsByIds(seedIds).values()];
  const taste = averageVector(vectors);
  if (!taste) {
    console.error(`No embedded items found for ids: ${seedIds.join(", ")}`);
    process.exit(1);
  }
  results = rankByVector(taste, {
    limit: args.limit,
    exclude: new Set(seedIds),
  });
  label = `Ranked by similarity to liked items: ${seedIds.join(", ")}`;
} else {
  const profileVector = getTasteVector();
  if (profileVector) {
    results = rankByVector(profileVector, { limit: args.limit });
    label = "Ranked by your taste profile (from feedback events)";
  } else {
    results = rankByFreshness(args.limit);
    label =
      "No taste signal yet — newest items (like/dislike items or pass --query)";
  }
}

if (args.json) {
  console.log(JSON.stringify({ label, results }, null, 2));
} else {
  print(results, label);
}
