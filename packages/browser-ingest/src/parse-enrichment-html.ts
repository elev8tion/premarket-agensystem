import type { CatalystEvidence } from "../../strategy/src/qualify.js";
import type { CandidateEnrichment } from "./build-packet.js";

/**
 * Parse a simple symbol detail page / research note HTML into enrichment fields.
 * Looks for data attributes and labeled rows:
 *   data-field="currentMorningVolume"
 *   <tr><th>Country</th><td>US</td></tr>
 *   <article data-catalyst-kind="issuer-release" data-published-at="...">headline</article>
 */
export function parseSymbolEnrichmentHtml(
  html: string,
  meta: { symbol: string; source: string },
): CandidateEnrichment {
  const symbol = meta.symbol.toUpperCase();
  const enrichment: CandidateEnrichment = { symbol, sources: [meta.source] };
  const notes: string[] = [];

  const dataFields: Array<keyof CandidateEnrichment> = [
    "currentPrice",
    "currentMorningVolume",
    "threeMonthAverageDailyVolume",
    "country",
    "headquartersCountry",
    "baselinePrice0700",
    "peakPrice",
  ];

  for (const field of dataFields) {
    const re = new RegExp(`data-field=["']${field}["'][^>]*>([\\s\\S]*?)<`, "i");
    const match = re.exec(html) ?? new RegExp(`data-field=["']${field}["']\\s+content=["']([^"']+)["']`, "i").exec(html);
    if (!match?.[1]) continue;
    const raw = stripTags(match[1]).trim();
    assignField(enrichment, field, raw);
  }

  // labeled table rows: <th>Label</th><td>value</td>
  const rowRe = /<tr[^>]*>\s*<t[hd][^>]*>([\s\S]*?)<\/t[hd]>\s*<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi;
  for (const match of html.matchAll(rowRe)) {
    const label = stripTags(match[1] ?? "").toLowerCase();
    const value = stripTags(match[2] ?? "").trim();
    if (!value) continue;
    if (label.includes("morning volume") || label === "volume") assignField(enrichment, "currentMorningVolume", value);
    else if (label.includes("average") && label.includes("volume")) assignField(enrichment, "threeMonthAverageDailyVolume", value);
    else if (label.includes("country") || label.includes("incorporation")) assignField(enrichment, "country", value);
    else if (label.includes("07:00") || label.includes("7:00") || label.includes("baseline")) assignField(enrichment, "baselinePrice0700", value);
    else if (label.includes("peak") || label.includes("high")) assignField(enrichment, "peakPrice", value);
    else if (label.includes("price") || label.includes("last")) assignField(enrichment, "currentPrice", value);
  }

  const catalysts: CatalystEvidence[] = [];
  const catalystRe = /<article[^>]*data-catalyst-kind=["']([^"']+)["'][^>]*data-published-at=["']([^"']+)["'][^>]*>([\s\S]*?)<\/article>/gi;
  for (const match of html.matchAll(catalystRe)) {
    const kind = (match[1] ?? "other") as CatalystEvidence["kind"];
    const publishedAt = match[2] ?? "";
    const headline = stripTags(match[3] ?? "").trim();
    if (!headline || !publishedAt) continue;
    const independent = /data-independent-confirmation=["']true["']/i.test(match[0] ?? "");
    catalysts.push({
      kind: normalizeCatalystKind(kind),
      headline,
      source: meta.source,
      publishedAt,
      ...(independent ? { independentConfirmation: true } : {}),
    });
  }
  if (catalysts.length > 0) enrichment.catalysts = catalysts;

  if (Object.keys(enrichment).length <= 2) {
    notes.push("No structured enrichment fields found in HTML");
  }
  if (notes.length) enrichment.researchNotes = notes;
  return enrichment;
}

function assignField(target: CandidateEnrichment, field: keyof CandidateEnrichment, raw: string): void {
  if (field === "currentMorningVolume" || field === "threeMonthAverageDailyVolume") {
    const n = Number(raw.replace(/,/g, ""));
    if (Number.isFinite(n)) (target as Record<string, unknown>)[field] = n;
    return;
  }
  if (field === "country" || field === "headquartersCountry") {
    (target as Record<string, unknown>)[field] = raw;
    return;
  }
  if (field === "currentPrice" || field === "baselinePrice0700" || field === "peakPrice") {
    const cleaned = raw.replace(/[$,]/g, "").replace(/%/g, "").trim();
    if (cleaned) (target as Record<string, unknown>)[field] = cleaned;
  }
}

function normalizeCatalystKind(kind: string): CatalystEvidence["kind"] {
  const allowed = new Set([
    "issuer-release",
    "regulatory-filing",
    "exchange-announcement",
    "wire-confirmation",
    "other",
  ]);
  return allowed.has(kind) ? (kind as CatalystEvidence["kind"]) : "other";
}

function stripTags(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
