import { chromium, type Page } from "playwright";
import { buildResearchPacket } from "./build-packet.js";
import { parseGainersHtmlTable } from "./parse-gainers-html.js";
import { parseStockAnalysisGainersHtml } from "./adapters/parse-stockanalysis-gainers.js";
import { mergeEnrichments } from "./enrich.js";
import type { BrowserResearchPacket } from "./types.js";

export type CaptureOptions = {
  sessionLocalDate: string;
  timezone?: string;
  topN?: number;
  /** Public page with an HTML table of gainers. */
  gainersUrl: string;
  /** Optional CSS selector that contains the table HTML. Defaults to first table. */
  tableSelector?: string;
  headless?: boolean;
  timeoutMs?: number;
};

/**
 * Live browser capture of a public gainers table into BrowserResearchPacket.
 * StockAnalysis pages also pull Pre. Volume into candidate enrichments when present.
 */
export async function captureGainersPacket(options: CaptureOptions): Promise<BrowserResearchPacket> {
  const browser = await chromium.launch({ headless: options.headless ?? true });
  try {
    const page = await browser.newPage({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });
    page.setDefaultTimeout(options.timeoutMs ?? 45_000);
    await page.goto(options.gainersUrl, { waitUntil: "domcontentloaded" });
    // allow JS tables to paint
    try {
      await page.locator("table tbody tr").first().waitFor({ state: "visible", timeout: 15_000 });
    } catch {
      // continue; parser will fail clearly if empty
    }
    const html = await extractTableHtml(page, options.tableSelector);
    const observedAt = new Date().toISOString();
    const limit = options.topN ?? 20;

    if (/stockanalysis\.com/i.test(options.gainersUrl)) {
      try {
        const parsed = parseStockAnalysisGainersHtml(html, {
          source: options.gainersUrl,
          observedAt,
          limit,
        });
        let packet = buildResearchPacket({
          sessionLocalDate: options.sessionLocalDate,
          timezone: options.timezone ?? "America/New_York",
          sourceNotes: [
            `Captured via Playwright from ${options.gainersUrl}`,
            "StockAnalysis premarket table (includes pre volume when present)",
          ],
          gainers: parsed.gainers,
          enrichments: parsed.enrichments,
          capturedAt: observedAt,
        });
        packet = mergeEnrichments(packet, parsed.enrichments);
        return packet;
      } catch {
        // fall through to generic parser
      }
    }

    const parsed = parseGainersHtmlTable(html, {
      source: options.gainersUrl,
      observedAt,
      limit,
    });
    return buildResearchPacket({
      sessionLocalDate: options.sessionLocalDate,
      timezone: options.timezone ?? "America/New_York",
      sourceNotes: [
        `Captured via Playwright from ${options.gainersUrl}`,
        "Run enrichment (Finviz/Yahoo auto) for volume/country/catalysts/07:00",
      ],
      gainers: parsed.rows,
      capturedAt: observedAt,
    });
  } finally {
    await browser.close();
  }
}

async function extractTableHtml(page: Page, selector?: string): Promise<string> {
  if (selector) {
    const loc = page.locator(selector).first();
    await loc.waitFor({ state: "visible" });
    return loc.evaluate((el) => el.outerHTML);
  }
  const table = page.locator("table").first();
  await table.waitFor({ state: "visible" });
  return table.evaluate((el) => el.outerHTML);
}
