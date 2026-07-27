import type { CatalystEvidence } from "../../strategy/src/qualify.js";
import type { CandidateEnrichment } from "./build-packet.js";
import type { BrowserCandidateRow, BrowserResearchPacket } from "./types.js";

export type EnrichmentGap = {
  symbol: string;
  missing: string[];
  readyForQualification: boolean;
  readyForEntryMath: boolean;
};

const QUALIFY_FIELDS = [
  "currentMorningVolume",
  "threeMonthAverageDailyVolume",
  "country",
  "catalysts",
] as const;

const ENTRY_FIELDS = ["baselinePrice0700", "peakPrice"] as const;

export function assessEnrichmentGaps(packet: BrowserResearchPacket): EnrichmentGap[] {
  return packet.candidates.map((candidate) => {
    const missing: string[] = [];
    if (!(candidate.currentMorningVolume > 0)) missing.push("currentMorningVolume");
    if (!(candidate.threeMonthAverageDailyVolume > 0)) missing.push("threeMonthAverageDailyVolume");
    if (!candidate.country || candidate.country === "UNKNOWN") missing.push("country");
    if (!candidate.catalysts || candidate.catalysts.length === 0) missing.push("catalysts");
    if (!candidate.baselinePrice0700) missing.push("baselinePrice0700");
    if (!candidate.peakPrice) missing.push("peakPrice");
    if (!candidate.currentPrice) missing.push("currentPrice");

    const readyForQualification = QUALIFY_FIELDS.every((field) => !missing.includes(field));
    const readyForEntryMath = readyForQualification && ENTRY_FIELDS.every((field) => !missing.includes(field));
    return {
      symbol: candidate.symbol,
      missing,
      readyForQualification,
      readyForEntryMath,
    };
  });
}

export function formatEnrichmentPlan(packet: BrowserResearchPacket): string {
  const gaps = assessEnrichmentGaps(packet);
  const lines = [
    `# Per-symbol enrichment plan`,
    ``,
    `Session: ${packet.sessionLocalDate} (${packet.timezone})`,
    `Candidates: ${packet.candidates.length}`,
    ``,
  ];
  for (const gap of gaps) {
    const status = gap.readyForEntryMath
      ? "READY"
      : gap.readyForQualification
        ? "NEED_ENTRY_PRICES"
        : "NEED_RESEARCH";
    lines.push(`## ${gap.symbol} [${status}]`);
    if (gap.missing.length === 0) lines.push("- complete");
    else for (const field of gap.missing) lines.push(`- missing: ${field}`);
    lines.push("");
  }
  lines.push(`Write enrichments JSON and run:`);
  lines.push("```sh");
  lines.push("pnpm enrich -- --packet <session.json> --from <enrichments.json>");
  lines.push("pnpm shortlist -- --packet <session.json> --now HH:mm");
  lines.push("```");
  return lines.join("\n");
}

export function mergeEnrichments(
  packet: BrowserResearchPacket,
  enrichments: CandidateEnrichment[],
): BrowserResearchPacket {
  const bySymbol = new Map(enrichments.map((row) => [row.symbol.toUpperCase(), row]));
  const candidates: BrowserCandidateRow[] = packet.candidates.map((candidate) => {
    const extra = bySymbol.get(candidate.symbol.toUpperCase());
    if (!extra) return candidate;
    return applyEnrichment(candidate, extra);
  });

  // allow enrichments for symbols not yet present
  for (const extra of enrichments) {
    const symbol = extra.symbol.toUpperCase();
    if (candidates.some((c) => c.symbol === symbol)) continue;
    candidates.push(applyEnrichment({
      symbol,
      currentPrice: extra.currentPrice ?? "0",
      currentMorningVolume: 0,
      threeMonthAverageDailyVolume: 0,
      country: "UNKNOWN",
      catalysts: [],
      sources: extra.sources ?? [],
    }, extra));
  }

  return {
    ...packet,
    capturedAt: new Date().toISOString(),
    sourceNotes: [
      ...packet.sourceNotes,
      `Enriched ${enrichments.length} symbol record(s) at ${new Date().toISOString()}`,
    ],
    candidates,
  };
}

function applyEnrichment(base: BrowserCandidateRow, extra: CandidateEnrichment): BrowserCandidateRow {
  const catalysts: CatalystEvidence[] = extra.catalysts
    ? [...base.catalysts, ...extra.catalysts]
    : base.catalysts;
  const sources = uniqueStrings([
    ...base.sources,
    ...(extra.sources ?? []),
  ]);
  const researchNotes = uniqueStrings([
    ...(base.researchNotes ?? []),
    ...(extra.researchNotes ?? []),
  ]);

  return {
    symbol: base.symbol.toUpperCase(),
    currentPrice: extra.currentPrice ?? base.currentPrice,
    currentMorningVolume: extra.currentMorningVolume ?? base.currentMorningVolume,
    threeMonthAverageDailyVolume: extra.threeMonthAverageDailyVolume ?? base.threeMonthAverageDailyVolume,
    country: extra.country ?? base.country,
    ...(extra.headquartersCountry !== undefined || base.headquartersCountry !== undefined
      ? { headquartersCountry: extra.headquartersCountry ?? base.headquartersCountry }
      : {}),
    ...(extra.baselinePrice0700 !== undefined || base.baselinePrice0700 !== undefined
      ? { baselinePrice0700: extra.baselinePrice0700 ?? base.baselinePrice0700 }
      : {}),
    ...(extra.peakPrice !== undefined || base.peakPrice !== undefined
      ? { peakPrice: extra.peakPrice ?? base.peakPrice }
      : {}),
    catalysts: dedupeCatalysts(catalysts),
    ...(researchNotes.length > 0 ? { researchNotes } : {}),
    sources,
  };
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))];
}

function dedupeCatalysts(catalysts: CatalystEvidence[]): CatalystEvidence[] {
  const seen = new Set<string>();
  const out: CatalystEvidence[] = [];
  for (const item of catalysts) {
    const key = `${item.kind}|${item.headline}|${item.source}|${item.publishedAt}|${item.url ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function assertEnrichments(value: unknown): CandidateEnrichment[] {
  if (!Array.isArray(value)) throw new Error("Enrichments must be a JSON array");
  return value.map((row, index) => {
    if (!row || typeof row !== "object") throw new Error(`Enrichment ${index} must be an object`);
    const item = row as CandidateEnrichment;
    if (!item.symbol || typeof item.symbol !== "string") {
      throw new Error(`Enrichment ${index} requires symbol`);
    }
    if (item.catalysts !== undefined && !Array.isArray(item.catalysts)) {
      throw new Error(`Enrichment ${item.symbol} catalysts must be an array`);
    }
    if (item.currentMorningVolume !== undefined && !(item.currentMorningVolume >= 0)) {
      throw new Error(`Enrichment ${item.symbol} currentMorningVolume invalid`);
    }
    if (item.threeMonthAverageDailyVolume !== undefined && !(item.threeMonthAverageDailyVolume >= 0)) {
      throw new Error(`Enrichment ${item.symbol} threeMonthAverageDailyVolume invalid`);
    }
    return item;
  });
}
