#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  buildCapturePlan,
  captureDefaultGainers,
  formatCapturePlanMarkdown,
} from "../packages/browser-ingest/src/index.js";
import { loadStrategyConfig } from "../packages/strategy/src/index.js";

function todayInZone(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function parseArgs(argv: string[]) {
  let gainersUrl: string | undefined;
  let out: string | undefined;
  let date: string | undefined;
  let planOnly = false;
  let headed = false;
  let fixture = false;
  let sourceId: string | undefined;
  let topN: number | undefined;
  let tableSelector: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--url") gainersUrl = argv[++i];
    else if (arg === "--out") out = argv[++i];
    else if (arg === "--date") date = argv[++i];
    else if (arg === "--top") topN = Number(argv[++i]);
    else if (arg === "--selector") tableSelector = argv[++i];
    else if (arg === "--source") sourceId = argv[++i];
    else if (arg === "--plan-only") planOnly = true;
    else if (arg === "--headed") headed = true;
    else if (arg === "--fixture") fixture = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(`Usage:
  pnpm capture -- --plan-only
  pnpm capture -- [--fixture] [--source id] [--url url] [--out path] [--date YYYY-MM-DD] [--top N]`);
      process.exit(0);
    }
  }
  return { gainersUrl, out, date, planOnly, headed, fixture, sourceId, topN, tableSelector };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const config = loadStrategyConfig();
  const sessionLocalDate = args.date ?? todayInZone(config.PRIMARY_EXCHANGE_TIMEZONE);
  const outputPath = args.out ?? `fixtures/browser-research/session-${sessionLocalDate}.json`;
  const plan = buildCapturePlan({
    sessionLocalDate,
    timezone: config.PRIMARY_EXCHANGE_TIMEZONE,
    topN: args.topN ?? config.TOP_N_GAINERS,
    outputPath,
  });

  if (args.planOnly) {
    console.log(formatCapturePlanMarkdown(plan));
    return;
  }

  const packet = await captureDefaultGainers({
    sessionLocalDate,
    timezone: config.PRIMARY_EXCHANGE_TIMEZONE,
    topN: args.topN ?? config.TOP_N_GAINERS,
    headless: !args.headed,
    ...(args.fixture ? { fixtureMode: true } : {}),
    ...(args.sourceId ? { sourceId: args.sourceId } : {}),
    ...(args.gainersUrl ? { urlOverride: args.gainersUrl } : {}),
    ...(args.tableSelector ? { tableSelectorOverride: args.tableSelector } : {}),
  });

  const abs = resolve(process.cwd(), outputPath);
  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, `${JSON.stringify(packet, null, 2)}\n`);
  console.log(`Wrote ${outputPath}`);
  console.log(`Gainers: ${packet.gainers.map((g) => g.symbol).join(", ")}`);
  console.log("Next: pnpm enrich -- --packet <path> --plan-only | --from enrichments.json");
  console.log("Then: pnpm shortlist -- --packet <path> --now HH:mm");
  console.log("Or:   pnpm session -- --once --fixture");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
