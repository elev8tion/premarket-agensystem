import { chromium, type Page } from "playwright";
import { buildResearchPacket } from "./build-packet.js";
import { parseGainersHtmlTable } from "./parse-gainers-html.js";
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
 * Candidate enrichment fields (ADV, country, 07:00 baseline, catalysts) remain
 * for a follow-up agent pass or manual fill — this step gets the ranked list.
 */
export async function captureGainersPacket(options: CaptureOptions): Promise<BrowserResearchPacket> {
  const browser = await chromium.launch({ headless: options.headless ?? true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(options.timeoutMs ?? 45_000);
    await page.goto(options.gainersUrl, { waitUntil: "domcontentloaded" });
    const html = await extractTableHtml(page, options.tableSelector);
    const observedAt = new Date().toISOString();
    const parsed = parseGainersHtmlTable(html, {
      source: options.gainersUrl,
      observedAt,
      limit: options.topN ?? 20,
    });
    return buildResearchPacket({
      sessionLocalDate: options.sessionLocalDate,
      timezone: options.timezone ?? "America/New_York",
      sourceNotes: [
        `Captured via Playwright from ${options.gainersUrl}`,
        "Volume/country/catalyst/07:00 fields need enrichment pass before full qualification",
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
