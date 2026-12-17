#!/usr/bin/env node
import { execFileSync } from "node:child_process";

function run(args) {
  execFileSync("npx", ["wrangler", ...args], { stdio: "inherit" });
}

const mode = process.argv[2] || "init";

if (mode === "init") {
  run(["d1", "execute", "easy-flags", "--remote", "--file=scripts/schema.sql"]);
  console.log("Remote D1 schema and seed applied. Verify with: pnpm db:counts:remote");
} else if (mode === "local") {
  run(["d1", "execute", "easy-flags", "--local", "--file=scripts/schema.sql"]);
  console.log("Local D1 schema applied.");
} else {
  console.error(`Unknown mode: ${mode}. Use init (remote) or local.`);
  process.exit(1);
}
