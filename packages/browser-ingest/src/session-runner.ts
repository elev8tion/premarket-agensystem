import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildShortlist, renderShortlistHtml, type ShortlistReport } from "../../manual-desk/src/index.js";
import { loadStrategyConfig, type StrategyConfig } from "../../strategy/src/index.js";
import { captureDefaultGainers, GainersCaptureError, type GainersCaptureRequest } from "./adapters/gainers-adapter.js";
import { type EnrichmentGap } from "./enrich.js";
import { runEnrichmentPipeline } from "./enrichment-pipeline.js";
import { buildSessionPaths, type SessionArtifactPaths } from "./session-paths.js";
import { loadBrowserSourcesConfig, type BrowserSourcesConfig } from "./sources.js";
import type { BrowserResearchPacket } from "./types.js";

export type SessionRunnerDeps = {
  capture: (req: GainersCaptureRequest) => Promise<BrowserResearchPacket>;
  enrich: (
    packet: BrowserResearchPacket,
    sources: BrowserSourcesConfig,
    headless?: boolean,
    localHHmm?: string,
  ) => Promise<{ packet: BrowserResearchPacket; gaps: EnrichmentGap[]; notes: string[] }>;
  shortlist: typeof buildShortlist;
  renderHtml: typeof renderShortlistHtml;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  writeFile: typeof writeFile;
  mkdir: typeof mkdir;
  appendFile: typeof appendFile;
};

export type SessionRunnerOptions = {
  once?: boolean;
  fixtureMode?: boolean;
  sourceId?: string;
  date?: string;
  nowLocalHHmm?: string;
  topN?: number;
  intervalMinutes?: number;
  headed?: boolean;
  enrichAuto?: boolean;
  skipEnrich?: boolean;
  artifactRoot?: string;
  maxCycles?: number;
  deps?: Partial<SessionRunnerDeps>;
};

export type SessionCycleResult = {
  cycleIndex: number;
  sessionLocalDate: string;
  localTimeHHmm: string;
  paths: SessionArtifactPaths;
  packet: BrowserResearchPacket;
  report: ShortlistReport;
  enrichmentSummary: { ready: number; total: number; gaps: EnrichmentGap[] };
  errors: string[];
};

function defaultDeps(): SessionRunnerDeps {
  return {
    capture: captureDefaultGainers,
    enrich: async (packet, sources, headless, localHHmm) =>
      runEnrichmentPipeline(packet, {
        sources,
        headless: headless ?? true,
        autoSites: true,
        ...(localHHmm !== undefined ? { localHHmm } : {}),
      }),
    shortlist: buildShortlist,
    renderHtml: renderShortlistHtml,
    now: () => new Date(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    writeFile,
    mkdir,
    appendFile,
  };
}

export function formatInTimeZone(date: Date, timeZone: string): { date: string; hhmm: string } {
  const datePart = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return { date: datePart, hhmm: timePart };
}

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export async function runSessionCycle(
  cycleIndex: number,
  options: SessionRunnerOptions,
  strategy: StrategyConfig,
  sources: BrowserSourcesConfig,
  deps: SessionRunnerDeps,
): Promise<SessionCycleResult> {
  const errors: string[] = [];
  const now = deps.now();
  const zoned = formatInTimeZone(now, strategy.PRIMARY_EXCHANGE_TIMEZONE);
  const sessionLocalDate = options.date ?? zoned.date;
  const localTimeHHmm = options.nowLocalHHmm ?? zoned.hhmm;
  const paths = buildSessionPaths(
    sessionLocalDate,
    localTimeHHmm,
    options.artifactRoot ?? sources.session.artifactRoot,
    sources.session.writeCycleSubdirs,
  );

  await deps.mkdir(paths.sessionDir, { recursive: true });
  if (paths.cycleDir) await deps.mkdir(paths.cycleDir, { recursive: true });

  const topN = options.topN ?? strategy.TOP_N_GAINERS;
  let packet: BrowserResearchPacket | undefined;
  const captureReq: GainersCaptureRequest = {
    sessionLocalDate,
    timezone: strategy.PRIMARY_EXCHANGE_TIMEZONE,
    topN,
    headless: !(options.headed ?? false),
    ...(options.fixtureMode ? { fixtureMode: true } : {}),
    ...(options.sourceId ? { sourceId: options.sourceId } : {}),
    sourcesConfig: sources,
  };

  try {
    packet = await deps.capture(captureReq);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    errors.push(message);
    const retryable = !(error instanceof GainersCaptureError) || error.retryable;
    if (retryable) {
      await deps.sleep(1_000);
      try {
        packet = await deps.capture(captureReq);
        errors.push("capture succeeded on retry");
      } catch (retryError) {
        const retryMessage = retryError instanceof Error ? retryError.message : String(retryError);
        errors.push(`capture retry failed: ${retryMessage}`);
        throw new Error(errors.join(" | "));
      }
    } else {
      throw new Error(errors.join(" | "));
    }
  }

  let gaps: EnrichmentGap[] = [];
  if (!options.skipEnrich && (options.enrichAuto ?? true)) {
    const enriched = await deps.enrich(packet, sources, !(options.headed ?? false), localTimeHHmm);
    packet = enriched.packet;
    gaps = enriched.gaps;
  } else {
    const { assessEnrichmentGaps } = await import("./enrich.js");
    gaps = assessEnrichmentGaps(packet);
  }

  const report = deps.shortlist(packet, {}, { nowLocalHHmm: localTimeHHmm });
  const html = deps.renderHtml(report, {
    packetLabel: paths.packet,
    nowLocalHHmm: localTimeHHmm,
    sessionLocalDate,
  });

  await deps.writeFile(paths.packet, `${JSON.stringify(packet, null, 2)}\n`);
  await deps.writeFile(paths.shortlistJson, `${JSON.stringify(report, null, 2)}\n`);
  await deps.writeFile(paths.shortlistHtml, html);
  await deps.writeFile(paths.enrichmentGaps, `${JSON.stringify(gaps, null, 2)}\n`);

  if (paths.cycleDir) {
    await deps.writeFile(join(paths.cycleDir, "packet.json"), `${JSON.stringify(packet, null, 2)}\n`);
    await deps.writeFile(join(paths.cycleDir, "shortlist.json"), `${JSON.stringify(report, null, 2)}\n`);
    await deps.writeFile(join(paths.cycleDir, "shortlist.html"), html);
  }

  const ready = gaps.filter((g) => g.readyForEntryMath).length;
  const buy = report.items.filter((i) => i.action === "BUY_LIMIT_IF_IN_WINDOW").length;
  const watch = report.items.filter((i) => i.action === "WATCH").length;
  const reject = report.rejected.length;
  const line = `[${deps.now().toISOString()}] cycle=${localTimeHHmm.replace(":", "")} local=${localTimeHHmm} capture=ok gainers=${packet.gainers.length} enrich_ready=${ready}/${gaps.length} shortlist_buy=${buy} watch=${watch} reject=${reject} execution=human-places-orders`;
  await deps.appendFile(paths.runLog, `${line}\n`);
  if (errors.length) {
    await deps.appendFile(paths.runLog, `[${deps.now().toISOString()}] notes: ${errors.join(" | ")}\n`);
  }

  return {
    cycleIndex,
    sessionLocalDate,
    localTimeHHmm,
    paths,
    packet,
    report,
    enrichmentSummary: { ready, total: gaps.length, gaps },
    errors,
  };
}

export async function runSession(options: SessionRunnerOptions = {}): Promise<SessionCycleResult[]> {
  const deps = { ...defaultDeps(), ...options.deps };
  const strategy = loadStrategyConfig();
  const sources = await loadBrowserSourcesConfig();
  const results: SessionCycleResult[] = [];
  const intervalMinutes = options.intervalMinutes ?? strategy.SCAN_INTERVAL_MINUTES;
  const maxCycles = options.maxCycles ?? (options.once ? 1 : 64);
  const endMinutes = minutes(strategy.DIP_BUY_WINDOW_END) + 2;

  for (let cycle = 0; cycle < maxCycles; cycle += 1) {
    if (!options.once && !options.nowLocalHHmm) {
      const { hhmm } = formatInTimeZone(deps.now(), strategy.PRIMARY_EXCHANGE_TIMEZONE);
      if (minutes(hhmm) > endMinutes) break;
    }

    const result = await runSessionCycle(cycle, options, strategy, sources, deps);
    results.push(result);

    if (options.once) break;
    if (options.nowLocalHHmm) break; // deterministic single step when clock forced without once
    await deps.sleep(intervalMinutes * 60_000);
  }

  return results;
}
