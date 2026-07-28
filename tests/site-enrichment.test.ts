import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  applySessionPriceTracking,
  parseFinvizQuoteHtml,
  parseStockAnalysisGainersHtml,
  parseYahooQuoteHtml,
  runEnrichmentPipeline,
  type BrowserResearchPacket,
} from "../packages/browser-ingest/src/index.js";
import { loadBrowserSourcesConfig } from "../packages/browser-ingest/src/index.js";

describe("site enrichment parsers", () => {
  it("parses Finviz quote volume and avg volume", async () => {
    const html = await readFile("fixtures/browser-research/sources/finviz-aapl.fixture.html", "utf8");
    const row = parseFinvizQuoteHtml(html, {
      symbol: "AAPL",
      source: "fixture:finviz",
    });
    expect(row.threeMonthAverageDailyVolume).toBeGreaterThan(1_000_000);
    expect(row.currentMorningVolume).toBeGreaterThan(1_000_000);
    expect(row.currentPrice).toBeTruthy();
  });

  it("parses Yahoo quote volume avg volume and news", async () => {
    const html = await readFile("fixtures/browser-research/sources/yahoo-aapl.fixture.html", "utf8");
    const row = parseYahooQuoteHtml(html, {
      symbol: "AAPL",
      source: "fixture:yahoo",
    });
    expect(row.currentMorningVolume).toBe(45_246_885);
    expect(row.threeMonthAverageDailyVolume).toBe(55_288_427);
    expect(row.catalysts?.length).toBeGreaterThan(0);
  });

  it("parses StockAnalysis gainers with pre volume", async () => {
    const html = await readFile("fixtures/browser-research/sources/stockanalysis-gainers.fixture.html", "utf8");
    const parsed = parseStockAnalysisGainersHtml(html, {
      source: "fixture:sa",
      observedAt: "2026-07-27T11:00:00Z",
    });
    expect(parsed.gainers[0]?.symbol).toBe("ABCD");
    expect(parsed.enrichments[0]?.currentMorningVolume).toBe(5_000_000);
    expect(parsed.enrichments[1]?.currentMorningVolume).toBe(800_000);
  });

  it("tracks peak and optional 07:00 baseline near open", () => {
    const packet: BrowserResearchPacket = {
      schemaVersion: 1,
      capturedAt: "2026-07-27T11:05:00Z",
      sessionLocalDate: "2026-07-27",
      timezone: "America/New_York",
      sourceNotes: [],
      gainers: [
        {
          rank: 1,
          symbol: "ABCD",
          preMarketGainPercent: "10.00",
          lastPrice: "5.50",
          source: "t",
          observedAt: "2026-07-27T11:05:00Z",
        },
      ],
      candidates: [
        {
          symbol: "ABCD",
          currentPrice: "5.50",
          currentMorningVolume: 0,
          threeMonthAverageDailyVolume: 0,
          country: "UNKNOWN",
          catalysts: [],
          sources: ["t"],
        },
      ],
    };
    const tracked = applySessionPriceTracking(packet, { localHHmm: "07:05" });
    expect(tracked.candidates[0]?.baselinePrice0700).toBe("5.50");
    expect(tracked.candidates[0]?.peakPrice).toBe("5.50");
  });

  it("pipeline merges external enrichments without requiring live network", async () => {
    const sources = await loadBrowserSourcesConfig();
    const packet: BrowserResearchPacket = {
      schemaVersion: 1,
      capturedAt: "2026-07-27T12:00:00Z",
      sessionLocalDate: "2026-07-27",
      timezone: "America/New_York",
      sourceNotes: [],
      gainers: [
        {
          rank: 1,
          symbol: "ABCD",
          preMarketGainPercent: "120.00",
          lastPrice: "8.40",
          source: "fixture",
          observedAt: "2026-07-27T12:00:00Z",
        },
      ],
      candidates: [
        {
          symbol: "ABCD",
          currentPrice: "8.40",
          currentMorningVolume: 0,
          threeMonthAverageDailyVolume: 0,
          country: "UNKNOWN",
          catalysts: [],
          sources: ["fixture"],
        },
      ],
    };
    const result = await runEnrichmentPipeline(packet, {
      sources,
      autoSites: false,
      localHHmm: "07:05",
      externalEnrichments: [
        {
          symbol: "ABCD",
          currentMorningVolume: 5_000_000,
          threeMonthAverageDailyVolume: 50_000,
          country: "US",
          peakPrice: "9.00",
          catalysts: [
            {
              kind: "issuer-release",
              headline: "Contract award",
              source: "issuer",
              publishedAt: "2026-07-27T10:00:00Z",
            },
          ],
        },
      ],
    });
    const abcd = result.packet.candidates[0]!;
    expect(abcd.currentMorningVolume).toBe(5_000_000);
    expect(abcd.country).toBe("US");
    expect(abcd.baselinePrice0700).toBe("8.40"); // from session tracking near 07:00
    expect(result.gaps[0]?.readyForEntryMath).toBe(true);
  });
});
