import type { BrowserGainerRow } from "../types.js";
import { parseCompactNumber } from "./parse-finviz-quote.js";
import type { CandidateEnrichment } from "../build-packet.js";

/**
 * Parse StockAnalysis premarket gainers table.
 * Columns typically: No., Symbol, Company, % Change, Premkt. Price, Pre. Volume, Market Cap
 */
export function parseStockAnalysisGainersHtml(
  html: string,
  meta: { source: string; observedAt: string; limit?: number },
): { gainers: BrowserGainerRow[]; enrichments: CandidateEnrichment[] } {
  const headerMatch = html.match(/<tr[^>]*>\s*<th[\s\S]*?<\/tr>/i);
  if (!headerMatch) throw new Error("StockAnalysis: no header row");

  const headers = [...headerMatch[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map((m) =>
    strip(m[1] ?? "").toLowerCase(),
  );
  const symbolIdx = headers.findIndex((h) => h.includes("symbol") || h.includes("ticker"));
  const changeIdx = headers.findIndex((h) => h.includes("%") || h.includes("change"));
  const priceIdx = headers.findIndex((h) => h.includes("price") || h.includes("premkt") || h.includes("last"));
  const volumeIdx = headers.findIndex((h) => h.includes("volume") || h.includes("pre. vol") || h.includes("pre vol"));
  if (symbolIdx < 0 || changeIdx < 0 || priceIdx < 0) {
    throw new Error(`StockAnalysis: missing columns in ${headers.join(", ")}`);
  }

  const body = html.slice(html.indexOf(headerMatch[0]) + headerMatch[0].length);
  const gainers: BrowserGainerRow[] = [];
  const enrichments: CandidateEnrichment[] = [];

  for (const rowMatch of body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...(rowMatch[1] ?? "").matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
      strip(m[1] ?? ""),
    );
    if (cells.length === 0) continue;
    const symbol = (cells[symbolIdx] ?? "").toUpperCase();
    if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) continue;
    const changeRaw = (cells[changeIdx] ?? "").replace(/%/g, "").replace(/,/g, "").trim();
    const priceRaw = (cells[priceIdx] ?? "").replace(/[$,]/g, "").trim();
    if (!changeRaw || !priceRaw) continue;

    const change = Number(changeRaw);
    const price = Number(priceRaw);
    if (!Number.isFinite(change) || !Number.isFinite(price)) continue;

    gainers.push({
      rank: gainers.length + 1,
      symbol,
      preMarketGainPercent: change.toFixed(2),
      lastPrice: price.toFixed(2),
      source: meta.source,
      observedAt: meta.observedAt,
    });

    const enrichment: CandidateEnrichment = {
      symbol,
      currentPrice: price.toFixed(2),
      sources: [meta.source],
    };
    if (volumeIdx >= 0) {
      const vol = parseCompactNumber((cells[volumeIdx] ?? "").replace(/,/g, ""));
      if (vol !== undefined) enrichment.currentMorningVolume = vol;
    }
    // Infer rough peak as last if we only have one print; baseline left for session tracker / enrich
    enrichment.peakPrice = price.toFixed(2);
    enrichments.push(enrichment);

    if (meta.limit && gainers.length >= meta.limit) break;
  }

  if (gainers.length === 0) throw new Error("StockAnalysis: no gainer rows parsed");
  return { gainers, enrichments };
}

function strip(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
