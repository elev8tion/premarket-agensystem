import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertBrowserResearchPacket,
  buildCapturePlan,
  buildResearchPacket,
  captureGainersPacket,
  parseGainersHtmlTable,
} from "../packages/browser-ingest/src/index.js";

describe("browser ingest", () => {
  it("parses a public-style gainers HTML table", async () => {
    const html = await readFile("fixtures/browser-research/sample-gainers-table.html", "utf8");
    const parsed = parseGainersHtmlTable(html, {
      source: "fixture:sample-gainers-table",
      observedAt: "2026-07-27T11:30:00Z",
      limit: 3,
    });
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[0]?.symbol).toBe("ABCD");
    expect(parsed.rows[0]?.preMarketGainPercent).toBe("120.00");
    expect(parsed.rows[0]?.lastPrice).toBe("8.40");
  });

  it("builds a research packet skeleton from gainers", () => {
    const packet = buildResearchPacket({
      sessionLocalDate: "2026-07-27",
      gainers: [
        {
          rank: 1,
          symbol: "ABCD",
          preMarketGainPercent: "120.00",
          lastPrice: "8.40",
          source: "fixture",
          observedAt: "2026-07-27T11:30:00Z",
        },
      ],
      enrichments: [
        {
          symbol: "ABCD",
          currentMorningVolume: 5_000_000,
          threeMonthAverageDailyVolume: 50_000,
          country: "US",
          baselinePrice0700: "3.50",
          peakPrice: "9.00",
          catalysts: [
            {
              kind: "issuer-release",
              headline: "Contract",
              source: "issuer",
              publishedAt: "2026-07-27T10:00:00Z",
            },
          ],
        },
      ],
    });
    expect(assertBrowserResearchPacket(packet).candidates[0]?.country).toBe("US");
    expect(packet.candidates[0]?.baselinePrice0700).toBe("3.50");
  });

  it("creates a capture plan for the browser agent", () => {
    const plan = buildCapturePlan({ sessionLocalDate: "2026-07-27", topN: 20 });
    expect(plan.purpose).toBe("premarket-research-packet");
    expect(plan.targets.gainers.count).toBe(20);
    expect(plan.outputPath).toContain("2026-07-27");
  });

  it("captures gainers from a local HTML page via Playwright", async () => {
    const fileUrl = pathToFileURL(resolve("fixtures/browser-research/sample-gainers-table.html")).href;
    const packet = await captureGainersPacket({
      sessionLocalDate: "2026-07-27",
      gainersUrl: fileUrl,
      topN: 5,
      headless: true,
    });
    expect(packet.gainers.map((g) => g.symbol)).toEqual(["ABCD", "EFGH", "IJKL", "MNOP", "QRST"]);
    expect(packet.candidates).toHaveLength(5);
    expect(packet.sourceNotes.some((n) => n.includes("Playwright"))).toBe(true);
  }, 60_000);
});
