import type { CatalystEvidence } from "../../strategy/src/qualify.js";

/** Browser-agent research packet — human/agent filled, never a broker fill. */
export type BrowserResearchPacket = {
  schemaVersion: 1;
  capturedAt: string;
  sessionLocalDate: string; // YYYY-MM-DD in primary exchange zone
  timezone: string;
  sourceNotes: string[];
  gainers: BrowserGainerRow[];
  candidates: BrowserCandidateRow[];
};

export type BrowserGainerRow = {
  rank: number;
  symbol: string;
  preMarketGainPercent: string;
  lastPrice: string;
  source: string;
  observedAt: string;
};

export type BrowserCandidateRow = {
  symbol: string;
  currentPrice: string;
  currentMorningVolume: number;
  threeMonthAverageDailyVolume: number;
  country: string;
  headquartersCountry?: string;
  baselinePrice0700?: string;
  peakPrice?: string;
  catalysts: CatalystEvidence[];
  researchNotes?: string[];
  sources: string[];
};
