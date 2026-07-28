#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadBrowserResearchPacket } from "../packages/browser-ingest/src/index.js";
import { buildShortlist, renderShortlistHtml } from "../packages/manual-desk/src/index.js";

function parseArgs(argv: string[]) {
  let packet = "fixtures/browser-research/sample-session.json";
  let now = "09:10";
  let out = "fixtures/browser-research/shortlist-demo.html";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--packet") packet = argv[++i] ?? packet;
    else if (arg === "--now") now = argv[++i] ?? now;
    else if (arg === "--out") out = argv[++i] ?? out;
  }
  return { packet, now, out };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const packet = await loadBrowserResearchPacket(resolve(process.cwd(), args.packet));
  const report = buildShortlist(packet, {}, { nowLocalHHmm: args.now });
  const html = renderShortlistHtml(report, {
    packetLabel: args.packet,
    nowLocalHHmm: args.now,
  });
  const abs = resolve(process.cwd(), args.out);
  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, html);
  console.log(abs);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
