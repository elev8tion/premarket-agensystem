#!/usr/bin/env node
import { resolve } from "node:path";
import { loadBrowserResearchPacket } from "../packages/browser-ingest/src/index.js";
import { buildShortlist, formatShortlistText } from "../packages/manual-desk/src/index.js";

function parseArgs(argv: string[]) {
  let packet = "fixtures/browser-research/sample-session.json";
  let now: string | undefined;
  let json = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--packet") {
      packet = argv[++i] ?? packet;
    } else if (arg === "--now") {
      now = argv[++i];
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log("Usage: pnpm shortlist -- [--packet path] [--now HH:mm] [--json]");
      process.exit(0);
    }
  }
  return { packet, now, json };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const packet = await loadBrowserResearchPacket(resolve(process.cwd(), args.packet));
  const report = buildShortlist(packet, {}, args.now ? { nowLocalHHmm: args.now } : {});
  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatShortlistText(report));
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
