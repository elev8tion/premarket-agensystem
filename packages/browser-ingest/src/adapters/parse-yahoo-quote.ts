import type { CatalystEvidence } from "../../../strategy/src/qualify.js";
import type { CandidateEnrichment } from "../build-packet.js";
import { parseCompactNumber } from "./parse-finviz-quote.js";

/** Parse Yahoo Finance quote page text/HTML into enrichment fields. */
export function parseYahooQuoteHtml(
  html: string,
  meta: { symbol: string; source: string },
): CandidateEnrichment {
  const symbol = meta.symbol.toUpperCase();
  const enrichment: CandidateEnrichment = { symbol, sources: [meta.source] };
  const text = strip(html);

  const volume =
    matchNumber(text, /Volume\s+([0-9,.]+[KMB]?)/i) ??
    matchNumber(html, /data-field=["']regularMarketVolume["'][^>]*>([^<]+)/i);
  const avgVolume =
    matchNumber(text, /Avg\.?\s*Volume\s+([0-9,.]+[KMB]?)/i) ??
    matchNumber(html, /data-field=["']averageVolume["'][^>]*>([^<]+)/i) ??
    matchNumber(html, /data-field=["']averageDailyVolume3Month["'][^>]*>([^<]+)/i);
  const price =
    matchPrice(text, /(?:Price|At close:|Intraday)\s*\$?\s*([0-9,.]+)/i) ??
    matchPrice(html, /data-field=["']regularMarketPrice["'][^>]*>([^<]+)/i) ??
    matchPrice(html, /data-testid=["']qsp-price["'][^>]*>([^<]+)/i);

  if (volume !== undefined) enrichment.currentMorningVolume = volume;
  if (avgVolume !== undefined) enrichment.threeMonthAverageDailyVolume = avgVolume;
  if (price) enrichment.currentPrice = price;

  // Country sometimes appears in profile snippets embedded on quote page
  const country = text.match(/Country\/Region\s+([A-Za-z .]+)/i)?.[1]
    ?? text.match(/\bHeadquarters\s+[^,]*,\s*([A-Za-z .]+)/i)?.[1];
  if (country) enrichment.country = normalizeCountry(country.trim());

  const catalysts = extractYahooNews(html, meta.source);
  if (catalysts.length > 0) enrichment.catalysts = catalysts;

  if (!volume && !avgVolume && !price) {
    enrichment.researchNotes = ["Yahoo parse found no volume/price fields"];
  }
  return enrichment;
}

function matchNumber(text: string, re: RegExp): number | undefined {
  const m = text.match(re);
  if (!m?.[1]) return undefined;
  return parseCompactNumber(m[1]);
}

function matchPrice(text: string, re: RegExp): string | undefined {
  const m = text.match(re);
  if (!m?.[1]) return undefined;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n.toFixed(2) : undefined;
}

function extractYahooNews(html: string, source: string): CatalystEvidence[] {
  const out: CatalystEvidence[] = [];
  const seen = new Set<string>();
  const now = new Date().toISOString();
  // Yahoo often wraps headlines in h3 > a
  const re = /<h3[^>]*>\s*<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(re)) {
    const href = match[1] ?? "";
    const headline = strip(match[2] ?? "");
    if (headline.length < 28 || headline.length > 180) continue;
    if (seen.has(headline)) continue;
    seen.add(headline);
    const url = href.startsWith("http") ? href : `https://finance.yahoo.com${href}`;
    out.push({
      kind: "other",
      headline,
      source,
      publishedAt: now,
      url,
    });
    if (out.length >= 5) break;
  }
  return out;
}

function normalizeCountry(raw: string): string {
  const t = raw.trim();
  if (/^usa$|^u\.?s\.?a?\.?$|^united states$/i.test(t)) return "US";
  if (/^u\.?k\.?$|^united kingdom$/i.test(t)) return "UK";
  if (/^canada$/i.test(t)) return "Canada";
  if (/^china$/i.test(t)) return "China";
  return t;
}

function strip(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
