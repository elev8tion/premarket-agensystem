import { chromium } from "playwright";
import type { CandidateEnrichment } from "./build-packet.js";
import { parseSymbolEnrichmentHtml } from "./parse-enrichment-html.js";

export type SymbolPageTarget = {
  symbol: string;
  url: string;
};

/**
 * Visit public symbol research pages and parse structured enrichment fields.
 * Pages should expose data-field attributes or labeled rows (see parse-enrichment-html).
 */
export async function captureSymbolEnrichments(options: {
  targets: SymbolPageTarget[];
  headless?: boolean;
  timeoutMs?: number;
}): Promise<CandidateEnrichment[]> {
  if (options.targets.length === 0) return [];
  const browser = await chromium.launch({ headless: options.headless ?? true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(options.timeoutMs ?? 45_000);
    const out: CandidateEnrichment[] = [];
    for (const target of options.targets) {
      await page.goto(target.url, { waitUntil: "domcontentloaded" });
      const html = await page.content();
      out.push(parseSymbolEnrichmentHtml(html, {
        symbol: target.symbol,
        source: target.url,
      }));
    }
    return out;
  } finally {
    await browser.close();
  }
}
