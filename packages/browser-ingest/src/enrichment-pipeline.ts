import type { CandidateEnrichment } from "./build-packet.js";
import {
  assessEnrichmentGaps,
  mergeEnrichments,
  type EnrichmentGap,
} from "./enrich.js";
import { captureSymbolEnrichments, type SymbolPageTarget } from "./playwright-enrich.js";
import type { BrowserSourcesConfig } from "./sources.js";
import type { BrowserResearchPacket } from "./types.js";

export type EnrichmentPipelineOptions = {
  sources: BrowserSourcesConfig;
  headless?: boolean;
  maxSymbols?: number;
  externalEnrichments?: CandidateEnrichment[];
  pageTargets?: SymbolPageTarget[];
};

export async function runEnrichmentPipeline(
  packet: BrowserResearchPacket,
  options: EnrichmentPipelineOptions,
): Promise<{ packet: BrowserResearchPacket; gaps: EnrichmentGap[]; notes: string[] }> {
  const notes: string[] = [];
  let current = packet;
  const maxSymbols = options.maxSymbols ?? options.sources.symbolEnrichment.maxSymbols;

  if (options.externalEnrichments && options.externalEnrichments.length > 0) {
    current = mergeEnrichments(current, options.externalEnrichments);
    notes.push(`Merged ${options.externalEnrichments.length} external enrichment record(s)`);
  }

  if (options.pageTargets && options.pageTargets.length > 0) {
    const scraped = await safeCapture(options.pageTargets, options.headless, options.sources.symbolEnrichment.retryOnce, notes);
    if (scraped.length > 0) {
      current = mergeEnrichments(current, scraped);
      notes.push(`Scraped ${scraped.length} explicit symbol page(s)`);
    }
  }

  const templates = options.sources.symbolEnrichment.pageTemplates.filter((t) => t.enabled && t.urlTemplate.includes("{symbol}"));
  if (templates.length > 0) {
    const gaps = assessEnrichmentGaps(current);
    const incomplete = gaps
      .filter((g) => !g.readyForEntryMath)
      .slice(0, maxSymbols)
      .map((g) => g.symbol);
    const targets: SymbolPageTarget[] = [];
    for (const symbol of incomplete) {
      for (const template of templates) {
        targets.push({
          symbol,
          url: template.urlTemplate.replaceAll("{symbol}", encodeURIComponent(symbol.toLowerCase())),
        });
      }
    }
    if (targets.length > 0) {
      const scraped = await safeCapture(targets, options.headless, options.sources.symbolEnrichment.retryOnce, notes);
      if (scraped.length > 0) {
        current = mergeEnrichments(current, scraped);
        notes.push(`Template enrichment attempted for ${incomplete.length} symbol(s)`);
      }
    }
  }

  // Safe field sync from gainer last price only (never invent 07:00 baseline)
  const gainerPrice = new Map(current.gainers.map((g) => [g.symbol.toUpperCase(), g.lastPrice]));
  current = {
    ...current,
    candidates: current.candidates.map((c) => {
      const last = gainerPrice.get(c.symbol.toUpperCase());
      if (!last) return c;
      if (c.currentPrice && c.currentPrice !== "0") return c;
      return { ...c, currentPrice: last };
    }),
    sourceNotes: [
      ...current.sourceNotes,
      ...notes.map((n) => `[enrich] ${n}`),
    ],
  };

  const gaps = assessEnrichmentGaps(current);
  const ready = gaps.filter((g) => g.readyForEntryMath).length;
  notes.push(`Ready for entry math: ${ready}/${gaps.length}`);
  return { packet: current, gaps, notes };
}

async function safeCapture(
  targets: SymbolPageTarget[],
  headless: boolean | undefined,
  retryOnce: boolean,
  notes: string[],
): Promise<CandidateEnrichment[]> {
  try {
    return await captureSymbolEnrichments({ targets, headless: headless ?? true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    notes.push(`Enrichment scrape failed: ${message}`);
    if (!retryOnce) return [];
    try {
      notes.push("Retrying enrichment scrape once");
      return await captureSymbolEnrichments({ targets, headless: headless ?? true });
    } catch (retryError) {
      const retryMessage = retryError instanceof Error ? retryError.message : String(retryError);
      notes.push(`Enrichment retry failed: ${retryMessage}`);
      return [];
    }
  }
}
