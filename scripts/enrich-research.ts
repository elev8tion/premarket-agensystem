#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  assertBrowserResearchPacket,
  assertEnrichments,
  assessEnrichmentGaps,
  captureSymbolEnrichments,
  formatEnrichmentPlan,
  mergeEnrichments,
  type SymbolPageTarget,
} from "../packages/browser-ingest/src/index.js";

function parseArgs(argv: string[]) {
  let packet: string | undefined;
  let from: string | undefined;
  let pages: string | undefined;
  let out: string | undefined;
  let planOnly = false;
  let headed = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--packet") packet = argv[++i];
    else if (arg === "--from") from = argv[++i];
    else if (arg === "--pages") pages = argv[++i];
    else if (arg === "--out") out = argv[++i];
    else if (arg === "--plan-only") planOnly = true;
    else if (arg === "--headed") headed = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(`Usage:
  pnpm enrich -- --packet <session.json> --plan-only
  pnpm enrich -- --packet <session.json> --from <enrichments.json> [--out path]
  pnpm enrich -- --packet <session.json> --pages <symbol-pages.json> [--out path] [--headed]`);
      process.exit(0);
    }
  }
  return { packet, from, pages, out, planOnly, headed };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.packet) {
    console.error("Missing --packet");
    process.exitCode = 2;
    return;
  }
  const packetPath = resolve(process.cwd(), args.packet);
  const packet = assertBrowserResearchPacket(JSON.parse(await readFile(packetPath, "utf8")));

  if (args.planOnly) {
    console.log(formatEnrichmentPlan(packet));
    const gaps = assessEnrichmentGaps(packet);
    const ready = gaps.filter((g) => g.readyForEntryMath).length;
    console.log(`\nReady for full shortlist math: ${ready}/${gaps.length}`);
    return;
  }

  let enrichments = [] as ReturnType<typeof assertEnrichments>;
  if (args.from) {
    enrichments = assertEnrichments(JSON.parse(await readFile(resolve(process.cwd(), args.from), "utf8")));
  }
  if (args.pages) {
    const targets = JSON.parse(await readFile(resolve(process.cwd(), args.pages), "utf8")) as SymbolPageTarget[];
    if (!Array.isArray(targets)) throw new Error("--pages must be a JSON array of {symbol,url}");
    const scraped = await captureSymbolEnrichments({ targets, headless: !args.headed });
    enrichments = [...enrichments, ...scraped];
  }
  if (enrichments.length === 0) {
    console.error("Provide --from enrichments.json and/or --pages symbol-pages.json (or use --plan-only)");
    process.exitCode = 2;
    return;
  }

  const merged = mergeEnrichments(packet, enrichments);
  const outPath = resolve(process.cwd(), args.out ?? args.packet);
  await writeFile(outPath, `${JSON.stringify(merged, null, 2)}\n`);
  const gaps = assessEnrichmentGaps(merged);
  const ready = gaps.filter((g) => g.readyForEntryMath).length;
  console.log(`Wrote ${args.out ?? args.packet}`);
  console.log(`Enriched symbols: ${enrichments.map((e) => e.symbol).join(", ")}`);
  console.log(`Ready for full shortlist math: ${ready}/${gaps.length}`);
  for (const gap of gaps.filter((g) => !g.readyForEntryMath)) {
    console.log(`- ${gap.symbol}: missing ${gap.missing.join(", ")}`);
  }
  console.log(`Next: pnpm shortlist -- --packet ${args.out ?? args.packet} --now HH:mm`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
