import type { CandidateEnrichment } from "./build-packet.js";
import {
  assessEnrichmentGaps,
  mergeEnrichments,
  type EnrichmentGap,
} from "./enrich.js";
import { captureSymbolEnrichments, type SymbolPageTarget } from "./playwright-enrich.js";
import type { BrowserSourcesConfig } from "./sources.js";
import type { BrowserResearchPacket } from "./types.js";
import {
  applySessionPriceTracking,
  buildDefaultSiteTargets,
  captureSiteEnrichments,
} from "./adapters/site-enrich.js";

export type EnrichmentPipelineOptions = {
  sources: BrowserSourcesConfig;
  headless?: boolean;
  maxSymbols?: number;
  externalEnrichments?: CandidateEnrichment[];
  pageTargets?: SymbolPageTarget[];
  /** When true, scrape Finviz+Yahoo for incomplete symbols. */
  autoSites?: boolean;
  localHHmm?: string;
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
    const scraped = await safeGenericCapture(
      options.pageTargets,
      options.headless,
      options.sources.symbolEnrichment.retryOnce,
      notes,
    );
    if (scraped.length > 0) {
      current = mergeEnrichments(current, scraped);
      notes.push(`Scraped ${scraped.length} explicit symbol page(s)`);
    }
  }

  // Config page templates (generic HTML parser)
  const templates = options.sources.symbolEnrichment.pageTemplates.filter(
    (t) => t.enabled && t.urlTemplate.includes("{symbol}"),
  );
  if (templates.length > 0) {
    const gaps = assessEnrichmentGaps(current);
    const incomplete = gaps.filter((g) => !g.readyForEntryMath).slice(0, maxSymbols).map((g) => g.symbol);
    const targets: SymbolPageTarget[] = [];
    for (const symbol of incomplete) {
      for (const template of templates) {
        // Finviz/Yahoo use dedicated parsers via autoSites — skip those templates here
        if (/finviz\.com|yahoo\.com/i.test(template.urlTemplate)) continue;
        targets.push({
          symbol,
          url: template.urlTemplate.replaceAll("{symbol}", encodeURIComponent(symbol)),
        });
      }
    }
    if (targets.length > 0) {
      const scraped = await safeGenericCapture(
        targets,
        options.headless,
        options.sources.symbolEnrichment.retryOnce,
        notes,
      );
      if (scraped.length > 0) {
        current = mergeEnrichments(current, scraped);
        notes.push(`Template enrichment attempted for ${incomplete.length} symbol(s)`);
      }
    }
  }

  // Site-specific auto enrichment (Finviz volume/ADV + Yahoo volume/ADV/news)
  const autoSites = options.autoSites ?? true;
  if (autoSites) {
    const gaps = assessEnrichmentGaps(current);
    const incomplete = gaps
      .filter((g) => !g.readyForQualification || !g.readyForEntryMath)
      .slice(0, maxSymbols)
      .map((g) => g.symbol);
    if (incomplete.length > 0) {
      const targets = buildDefaultSiteTargets(incomplete);
      try {
        const scraped = await captureSiteEnrichments({
          targets,
          headless: options.headless ?? true,
          concurrency: 2,
        });
        // drop empty failed shells that only have researchNotes
        const useful = scraped.filter(
          (row) =>
            (row.currentMorningVolume && row.currentMorningVolume > 0) ||
            (row.threeMonthAverageDailyVolume && row.threeMonthAverageDailyVolume > 0) ||
            (row.country && row.country !== "UNKNOWN") ||
            (row.catalysts && row.catalysts.length > 0) ||
            row.currentPrice,
        );
        if (useful.length > 0) {
          current = mergeEnrichments(current, useful);
          notes.push(`Site enrichment (Finviz/Yahoo) merged ${useful.length} record(s) for ${incomplete.length} symbol(s)`);
        } else {
          notes.push("Site enrichment returned no usable fields");
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        notes.push(`Site enrichment failed: ${message}`);
        if (options.sources.symbolEnrichment.retryOnce) {
          try {
            const scraped = await captureSiteEnrichments({
              targets,
              headless: options.headless ?? true,
              concurrency: 1,
            });
            current = mergeEnrichments(current, scraped);
            notes.push("Site enrichment succeeded on retry");
          } catch (retryError) {
            notes.push(`Site enrichment retry failed: ${retryError instanceof Error ? retryError.message : String(retryError)}`);
          }
        }
      }
    }
  }

  // Track peak from gainer last; optionally set 07:00 baseline near open
  current = applySessionPriceTracking(current, {
    ...(options.localHHmm !== undefined ? { localHHmm: options.localHHmm } : {}),
  });

  // Safe field sync from gainer last price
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

  // If still missing official catalyst but we have news headlines, leave as other —
  // qualify still needs official kind; mark research note for operator.
  current = {
    ...current,
    candidates: current.candidates.map((c) => {
      if (c.catalysts.length > 0) return c;
      return {
        ...c,
        researchNotes: [...(c.researchNotes ?? []), "No official catalyst found; news-only if present"],
      };
    }),
  };

  const gaps = assessEnrichmentGaps(current);
  const ready = gaps.filter((g) => g.readyForEntryMath).length;
  notes.push(`Ready for entry math: ${ready}/${gaps.length}`);
  return { packet: current, gaps, notes };
}

async function safeGenericCapture(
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
      notes.push(`Enrichment retry failed: ${retryError instanceof Error ? retryError.message : String(retryError)}`);
      return [];
    }
  }
}
