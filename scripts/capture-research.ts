#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  buildCapturePlan,
  captureGainersPacket,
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
  let topN: number | undefined;
  let tableSelector: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--url") gainersUrl = argv[++i];
    else if (arg === "--out") out = argv[++i];
    else if (arg === "--date") date = argv[++i];
    else if (arg === "--top") topN = Number(argv[++i]);
    else if (arg === "--selector") tableSelector = argv[++i];
    else if (arg === "--plan-only") planOnly = true;
    else if (arg === "--headed") headed = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(`Usage:
  pnpm capture -- --plan-only [--date YYYY-MM-DD] [--out path]
  pnpm capture -- --url <public-gainers-url> [--out path] [--date YYYY-MM-DD] [--top N] [--selector css] [--headed]`);
      process.exit(0);
    }
  }
  return { gainersUrl, out, date, planOnly, headed, topN, tableSelector };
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

  if (!args.gainersUrl) {
    console.error("Missing --url. Use --plan-only for the research checklist, or pass a public gainers page URL.");
    process.exitCode = 2;
    return;
  }

  const packet = await captureGainersPacket({
    sessionLocalDate,
    timezone: config.PRIMARY_EXCHANGE_TIMEZONE,
    topN: args.topN ?? config.TOP_N_GAINERS,
    gainersUrl: args.gainersUrl,
    ...(args.tableSelector ? { tableSelector: args.tableSelector } : {}),
    headless: !args.headed,
  });

  const abs = resolve(process.cwd(), outputPath);
  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, `${JSON.stringify(packet, null, 2)}\n`);
  console.log(`Wrote ${outputPath}`);
  console.log(`Gainers: ${packet.gainers.map((g) => g.symbol).join(", ")}`);
  console.log(`Next: enrich candidates (volume/country/07:00/catalysts), then:`);
  console.log(`  pnpm shortlist -- --packet ${outputPath} --now HH:mm`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
