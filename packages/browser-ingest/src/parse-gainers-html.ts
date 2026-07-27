import type { BrowserGainerRow } from "./types.js";

export type ParsedGainerTable = {
  source: string;
  observedAt: string;
  rows: BrowserGainerRow[];
};

/**
 * Parse a simple HTML table of pre-market gainers.
 * Expected columns (header names, case-insensitive): Symbol, Change%, Price
 * or Symbol, % Change, Last
 */
export function parseGainersHtmlTable(
  html: string,
  meta: { source: string; observedAt: string; limit?: number },
): ParsedGainerTable {
  const headerMatch = html.match(/<tr[^>]*>\s*<th[\s\S]*?<\/tr>/i);
  if (!headerMatch) throw new Error("No header row found in gainer HTML");

  const headers = [...headerMatch[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map((m) =>
    stripTags(m[1] ?? "").toLowerCase(),
  );
  const symbolIdx = headers.findIndex((h) => h.includes("symbol") || h === "ticker");
  const changeIdx = headers.findIndex((h) => h.includes("change") || h.includes("%"));
  const priceIdx = headers.findIndex((h) => h.includes("price") || h.includes("last"));
  if (symbolIdx < 0 || changeIdx < 0 || priceIdx < 0) {
    throw new Error(`Missing required columns in headers: ${headers.join(", ")}`);
  }

  const body = html.slice(html.indexOf(headerMatch[0]) + headerMatch[0].length);
  const rowMatches = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const rows: BrowserGainerRow[] = [];
  for (const rowMatch of rowMatches) {
    const rowHtml = rowMatch[1] ?? "";
    const cells = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1] ?? ""));
    if (cells.length === 0) continue;
    const symbol = (cells[symbolIdx] ?? "").trim().toUpperCase();
    if (!symbol || !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) continue;
    const changeRaw = (cells[changeIdx] ?? "").replace(/,/g, "").replace(/%/g, "").trim();
    const priceRaw = (cells[priceIdx] ?? "").replace(/[$,]/g, "").trim();
    if (!changeRaw || !priceRaw) continue;
    rows.push({
      rank: rows.length + 1,
      symbol,
      preMarketGainPercent: normalizeNumber(changeRaw),
      lastPrice: normalizeNumber(priceRaw),
      source: meta.source,
      observedAt: meta.observedAt,
    });
    if (meta.limit && rows.length >= meta.limit) break;
  }
  if (rows.length === 0) throw new Error("No gainer rows parsed from HTML");
  return { source: meta.source, observedAt: meta.observedAt, rows };
}

function stripTags(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeNumber(value: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid number: ${value}`);
  return n.toFixed(2);
}
