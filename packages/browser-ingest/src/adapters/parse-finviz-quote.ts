import type { CatalystEvidence } from "../../../strategy/src/qualify.js";
import type { CandidateEnrichment } from "../build-packet.js";

/** Parse Finviz quote HTML into enrichment fields. */
export function parseFinvizQuoteHtml(
  html: string,
  meta: { symbol: string; source: string },
): CandidateEnrichment {
  const symbol = meta.symbol.toUpperCase();
  const enrichment: CandidateEnrichment = { symbol, sources: [meta.source] };
  const notes: string[] = [];

  const pairs = extractLabelValuePairs(html);
  const get = (...labels: string[]) => {
    for (const label of labels) {
      const hit = pairs.find(([k]) => k.toLowerCase() === label.toLowerCase());
      if (hit?.[1]) return hit[1];
    }
    return undefined;
  };

  const volume = get("Volume");
  const avgVolume = get("Avg Volume", "Average Volume");
  const price = get("Price");
  const prevClose = get("Prev Close");

  if (volume) {
    const n = parseCompactNumber(volume);
    if (n !== undefined) enrichment.currentMorningVolume = n;
  }
  if (avgVolume) {
    const n = parseCompactNumber(avgVolume);
    if (n !== undefined) enrichment.threeMonthAverageDailyVolume = n;
  }
  if (price) enrichment.currentPrice = normalizePrice(price);
  if (prevClose && !enrichment.baselinePrice0700) {
    // Not true 07:00 print — only a fallback baseline when premarket baseline missing.
    enrichment.baselinePrice0700 = normalizePrice(prevClose);
    notes.push("baselinePrice0700 set from Finviz Prev Close (not official 07:00 print)");
  }

  const country =
    extractDataAttr(html, "data-boxover-country") ??
    extractCountryFromText(html);
  if (country) enrichment.country = normalizeCountry(country);

  const catalysts = extractNewsCatalysts(html, meta.source);
  if (catalysts.length > 0) enrichment.catalysts = catalysts;

  if (notes.length) enrichment.researchNotes = notes;
  return enrichment;
}

function extractLabelValuePairs(html: string): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  // New Finviz snapshot layout: label div + content div
  const re =
    /snapshot-td-label[^>]*>([^<]+)<[\s\S]*?snapshot-td-content[^>]*>\s*(?:<b>)?([^<]+)/gi;
  for (const match of html.matchAll(re)) {
    const label = strip(match[1] ?? "");
    const value = strip(match[2] ?? "");
    if (label && value) pairs.push([label, value]);
  }
  // Fallback: classic td pairs
  if (pairs.length === 0) {
    const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    for (const row of html.matchAll(rowRe)) {
      const cells = [...(row[1] ?? "").matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
        strip(m[1] ?? ""),
      );
      for (let i = 0; i + 1 < cells.length; i += 2) {
        if (cells[i] && cells[i + 1]) pairs.push([cells[i]!, cells[i + 1]!]);
      }
    }
  }
  return pairs;
}

function extractDataAttr(html: string, attr: string): string | undefined {
  const re = new RegExp(`${attr}=["']([^"']+)["']`, "i");
  // Prefer ticker's own boxover if present near quote header; else first occurrence is unreliable for peers.
  // Use body text Country row if available.
  const m = re.exec(html);
  return m?.[1];
}

function extractCountryFromText(html: string): string | undefined {
  // Finviz often embeds country on peer chips; for the primary ticker, look for "Country" label first.
  const m = html.match(/>Country<\/div>[\s\S]*?<b>([^<]+)<\/b>/i)
    ?? html.match(/Country<\/[^>]+>\s*<[^>]+>\s*<b>([^<]+)<\/b>/i);
  if (m?.[1]) return strip(m[1]);
  // If listing is US-centric and no country label, leave undefined rather than inventing.
  return undefined;
}

function extractNewsCatalysts(html: string, source: string): CatalystEvidence[] {
  const out: CatalystEvidence[] = [];
  const seen = new Set<string>();
  const re = /<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const now = new Date().toISOString();
  for (const match of html.matchAll(re)) {
    const url = match[1] ?? "";
    const headline = strip(match[2] ?? "");
    if (headline.length < 28 || headline.length > 160) continue;
    if (!/news|article|finance\.yahoo|barrons|reuters|bloomberg|cnbc|wsj|sec\.gov/i.test(url + headline)) {
      continue;
    }
    if (seen.has(headline)) continue;
    seen.add(headline);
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

export function parseCompactNumber(raw: string): number | undefined {
  const text = raw.trim().toUpperCase().replace(/,/g, "");
  const m = text.match(/^(-?\d+(?:\.\d+)?)([KMB])?$/);
  if (!m) {
    const n = Number(text.replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : undefined;
  }
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return undefined;
  const mult = m[2] === "K" ? 1_000 : m[2] === "M" ? 1_000_000 : m[2] === "B" ? 1_000_000_000 : 1;
  return Math.round(base * mult);
}

function normalizePrice(raw: string): string {
  const n = Number(raw.replace(/[$,]/g, "").trim());
  if (!Number.isFinite(n)) return raw.trim();
  return n.toFixed(2);
}

function normalizeCountry(raw: string): string {
  const t = raw.trim();
  if (/^usa$|^u\.?s\.?a?\.?$|^united states$/i.test(t)) return "US";
  if (/^u\.?k\.?$|^united kingdom$|^great britain$/i.test(t)) return "UK";
  if (/^canada$|^can$/i.test(t)) return "Canada";
  if (/^china$|^chn$|^prc$/i.test(t)) return "China";
  return t;
}

function strip(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
