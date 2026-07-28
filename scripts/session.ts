#!/usr/bin/env node
import { runSession } from "../packages/browser-ingest/src/index.js";

function parseArgs(argv: string[]) {
  let once = false;
  let fixture = false;
  let sourceId: string | undefined;
  let date: string | undefined;
  let now: string | undefined;
  let top: number | undefined;
  let headed = false;
  let skipEnrich = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--once") once = true;
    else if (arg === "--fixture") fixture = true;
    else if (arg === "--source") sourceId = argv[++i];
    else if (arg === "--date") date = argv[++i];
    else if (arg === "--now") now = argv[++i];
    else if (arg === "--top") top = Number(argv[++i]);
    else if (arg === "--headed") headed = true;
    else if (arg === "--skip-enrich") skipEnrich = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(`Usage:
  pnpm session -- --once --fixture
  pnpm session -- --once [--source id] [--date YYYY-MM-DD] [--now HH:mm]
  pnpm session --                # loop until after entry window (live)`);
      process.exit(0);
    }
  }
  return { once, fixture, sourceId, date, now, top, headed, skipEnrich };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const results = await runSession({
    once: args.once || args.fixture || Boolean(args.now),
    fixtureMode: args.fixture,
    ...(args.sourceId ? { sourceId: args.sourceId } : {}),
    ...(args.date ? { date: args.date } : {}),
    ...(args.now ? { nowLocalHHmm: args.now } : {}),
    ...(args.top !== undefined && Number.isFinite(args.top) ? { topN: args.top } : {}),
    headed: args.headed,
    skipEnrich: args.skipEnrich,
    enrichAuto: !args.skipEnrich,
  });

  if (results.length === 0) {
    console.error("No session cycles completed");
    process.exitCode = 1;
    return;
  }

  for (const result of results) {
    const buy = result.report.items.filter((i) => i.action === "BUY_LIMIT_IF_IN_WINDOW").length;
    console.log(
      `cycle ${result.localTimeHHmm} gainers=${result.packet.gainers.length} buy=${buy} watch=${result.report.items.length - buy} reject=${result.report.rejected.length} enrich_ready=${result.enrichmentSummary.ready}/${result.enrichmentSummary.total}`,
    );
    console.log(`  packet: ${result.paths.packet}`);
    console.log(`  shortlist: ${result.paths.shortlistHtml}`);
    console.log("  YOU place the trades — system does not send orders");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
