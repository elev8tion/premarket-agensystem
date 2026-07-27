import type { CatalystEvidence } from "../../strategy/src/qualify.js";
import type { BrowserCandidateRow, BrowserGainerRow, BrowserResearchPacket } from "./types.js";

export type CandidateEnrichment = {
  symbol: string;
  currentPrice?: string;
  currentMorningVolume?: number;
  threeMonthAverageDailyVolume?: number;
  country?: string;
  headquartersCountry?: string;
  baselinePrice0700?: string;
  peakPrice?: string;
  catalysts?: CatalystEvidence[];
  researchNotes?: string[];
  sources?: string[];
};

export function buildResearchPacket(input: {
  sessionLocalDate: string;
  timezone?: string;
  sourceNotes?: string[];
  gainers: BrowserGainerRow[];
  enrichments?: CandidateEnrichment[];
  capturedAt?: string;
}): BrowserResearchPacket {
  const capturedAt = input.capturedAt ?? new Date().toISOString();
  const enrichmentBySymbol = new Map(
    (input.enrichments ?? []).map((row) => [row.symbol.toUpperCase(), row]),
  );

  const candidates: BrowserCandidateRow[] = input.gainers.map((gainer) => {
    const extra = enrichmentBySymbol.get(gainer.symbol.toUpperCase());
    const sources = [
      gainer.source,
      ...(extra?.sources ?? []),
    ].filter(Boolean);

    return {
      symbol: gainer.symbol.toUpperCase(),
      currentPrice: extra?.currentPrice ?? gainer.lastPrice,
      currentMorningVolume: extra?.currentMorningVolume ?? 0,
      threeMonthAverageDailyVolume: extra?.threeMonthAverageDailyVolume ?? 0,
      country: extra?.country ?? "UNKNOWN",
      ...(extra?.headquartersCountry !== undefined ? { headquartersCountry: extra.headquartersCountry } : {}),
      ...(extra?.baselinePrice0700 !== undefined ? { baselinePrice0700: extra.baselinePrice0700 } : {}),
      ...(extra?.peakPrice !== undefined ? { peakPrice: extra.peakPrice } : {}),
      catalysts: extra?.catalysts ?? [],
      ...(extra?.researchNotes !== undefined ? { researchNotes: extra.researchNotes } : {}),
      sources: sources.length > 0 ? sources : [gainer.source],
    };
  });

  return {
    schemaVersion: 1,
    capturedAt,
    sessionLocalDate: input.sessionLocalDate,
    timezone: input.timezone ?? "America/New_York",
    sourceNotes: input.sourceNotes ?? [],
    gainers: input.gainers.map((row, index) => ({ ...row, rank: index + 1 })),
    candidates,
  };
}
