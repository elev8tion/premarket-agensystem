import { chromium, type Page } from "playwright";
import type { CandidateEnrichment } from "../build-packet.js";
import { mergeEnrichments } from "../enrich.js";
import type { BrowserResearchPacket } from "../types.js";
import { parseFinvizQuoteHtml } from "./parse-finviz-quote.js";
import { parseYahooQuoteHtml } from "./parse-yahoo-quote.js";

export type SiteEnrichTarget = {
  symbol: string;
  provider: "finviz" | "yahoo";
  url: string;
};

export function buildDefaultSiteTargets(symbols: string[]): SiteEnrichTarget[] {
  const out: SiteEnrichTarget[] = [];
  for (const raw of symbols) {
    const symbol = raw.toUpperCase();
    out.push({
      symbol,
      provider: "finviz",
      url: `https://finviz.com/quote.ashx?t=${encodeURIComponent(symbol)}`,
    });
    out.push({
      symbol,
      provider: "yahoo",
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/`,
    });
  }
  return out;
}

export async function captureSiteEnrichments(options: {
  targets: SiteEnrichTarget[];
  headless?: boolean;
  timeoutMs?: number;
  concurrency?: number;
}): Promise<CandidateEnrichment[]> {
  if (options.targets.length === 0) return [];
  const browser = await chromium.launch({ headless: options.headless ?? true });
  const concurrency = Math.max(1, options.concurrency ?? 2);
  const results: CandidateEnrichment[] = [];
  try {
    for (let i = 0; i < options.targets.length; i += concurrency) {
      const batch = options.targets.slice(i, i + concurrency);
      const batchResults = await Promise.all(
        batch.map(async (target) => {
          const page = await browser.newPage({
            userAgent:
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          });
          page.setDefaultTimeout(options.timeoutMs ?? 45_000);
          try {
            await page.goto(target.url, { waitUntil: "domcontentloaded" });
            // Yahoo hydrates stats after first paint
            if (target.provider === "yahoo") {
              await page.waitForTimeout(2500);
            }
            const html = await page.content();
            return parseSiteHtml(html, target);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return {
              symbol: target.symbol,
              sources: [target.url],
              researchNotes: [`${target.provider} scrape failed: ${message}`],
            } satisfies CandidateEnrichment;
          } finally {
            await page.close();
          }
        }),
      );
      results.push(...batchResults);
    }
  } finally {
    await browser.close();
  }
  return collapseBySymbol(results);
}

export function parseSiteHtml(html: string, target: SiteEnrichTarget): CandidateEnrichment {
  if (target.provider === "finviz") {
    return parseFinvizQuoteHtml(html, { symbol: target.symbol, source: target.url });
  }
  return parseYahooQuoteHtml(html, { symbol: target.symbol, source: target.url });
}

/** Merge site enrichments into packet and track session peak/baseline heuristics. */
export function applySessionPriceTracking(
  packet: BrowserResearchPacket,
  options: { localHHmm?: string } = {},
): BrowserResearchPacket {
  const gainerBySymbol = new Map(packet.gainers.map((g) => [g.symbol.toUpperCase(), g]));
  const hhmm = options.localHHmm;
  const nearOpen = hhmm !== undefined && hhmm >= "07:00" && hhmm <= "07:20";

  const candidates = packet.candidates.map((c) => {
    const g = gainerBySymbol.get(c.symbol.toUpperCase());
    if (!g) return c;
    const last = g.lastPrice;
    let baselinePrice0700 = c.baselinePrice0700;
    let peakPrice = c.peakPrice;
    const notes = [...(c.researchNotes ?? [])];

    if (!baselinePrice0700 && nearOpen) {
      baselinePrice0700 = last;
      notes.push(`baselinePrice0700 captured from premarket last at ${hhmm} ET`);
    }
    if (!peakPrice) peakPrice = last;
    else if (Number(last) > Number(peakPrice)) peakPrice = last;

    return {
      ...c,
      currentPrice: c.currentPrice && c.currentPrice !== "0" ? c.currentPrice : last,
      ...(baselinePrice0700 !== undefined ? { baselinePrice0700 } : {}),
      ...(peakPrice !== undefined ? { peakPrice } : {}),
      ...(notes.length ? { researchNotes: notes } : {}),
    };
  });

  return { ...packet, candidates };
}

function collapseBySymbol(rows: CandidateEnrichment[]): CandidateEnrichment[] {
  // reuse merge semantics via a tiny packet shell
  const empty: BrowserResearchPacket = {
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    sessionLocalDate: "1970-01-01",
    timezone: "America/New_York",
    sourceNotes: [],
    gainers: [],
    candidates: rows.map((r) => ({
      symbol: r.symbol.toUpperCase(),
      currentPrice: r.currentPrice ?? "0",
      currentMorningVolume: r.currentMorningVolume ?? 0,
      threeMonthAverageDailyVolume: r.threeMonthAverageDailyVolume ?? 0,
      country: r.country ?? "UNKNOWN",
      catalysts: r.catalysts ?? [],
      sources: r.sources ?? [],
      ...(r.baselinePrice0700 !== undefined ? { baselinePrice0700: r.baselinePrice0700 } : {}),
      ...(r.peakPrice !== undefined ? { peakPrice: r.peakPrice } : {}),
      ...(r.researchNotes !== undefined ? { researchNotes: r.researchNotes } : {}),
    })),
  };
  // mergeEnrichments expects base candidates; fold sequentially
  let packet = empty;
  for (const row of rows) {
    packet = mergeEnrichments(packet, [row]);
  }
  // convert back to enrichments (omit undefined optional fields for exactOptionalPropertyTypes)
  return packet.candidates.map((c) => {
    const row: CandidateEnrichment = {
      symbol: c.symbol,
      currentPrice: c.currentPrice,
      sources: c.sources,
    };
    if (c.currentMorningVolume > 0) row.currentMorningVolume = c.currentMorningVolume;
    if (c.threeMonthAverageDailyVolume > 0) row.threeMonthAverageDailyVolume = c.threeMonthAverageDailyVolume;
    if (c.country && c.country !== "UNKNOWN") row.country = c.country;
    if (c.baselinePrice0700 !== undefined) row.baselinePrice0700 = c.baselinePrice0700;
    if (c.peakPrice !== undefined) row.peakPrice = c.peakPrice;
    if (c.catalysts.length > 0) row.catalysts = c.catalysts;
    if (c.researchNotes !== undefined && c.researchNotes.length > 0) row.researchNotes = c.researchNotes;
    return row;
  });
}
