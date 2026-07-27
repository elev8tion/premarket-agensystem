import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assessEnrichmentGaps,
  captureSymbolEnrichments,
  loadBrowserResearchPacket,
  mergeEnrichments,
  parseSymbolEnrichmentHtml,
} from "../packages/browser-ingest/src/index.js";
import { buildShortlist } from "../packages/manual-desk/src/index.js";

describe("per-symbol enrichment", () => {
  it("reports missing enrichment fields on a bare capture packet", async () => {
    const bare = {
      schemaVersion: 1 as const,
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
          observedAt: "2026-07-27T11:30:00Z",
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
    const gaps = assessEnrichmentGaps(bare);
    expect(gaps[0]?.readyForQualification).toBe(false);
    expect(gaps[0]?.missing).toEqual(expect.arrayContaining([
      "currentMorningVolume",
      "threeMonthAverageDailyVolume",
      "country",
      "catalysts",
      "baselinePrice0700",
      "peakPrice",
    ]));
  });

  it("merges enrichment JSON into a packet and enables shortlist math", async () => {
    const packet = await loadBrowserResearchPacket("fixtures/browser-research/sample-session.json");
    // strip enrichment from ABCD to simulate post-capture state
    const stripped = {
      ...packet,
      candidates: packet.candidates.map((c) =>
        c.symbol === "ABCD"
          ? {
              symbol: "ABCD",
              currentPrice: "8.40",
              currentMorningVolume: 0,
              threeMonthAverageDailyVolume: 0,
              country: "UNKNOWN",
              catalysts: [],
              sources: ["fixture"],
            }
          : c,
      ),
    };
    const enrichments = JSON.parse(await readFile("fixtures/browser-research/sample-enrichments.json", "utf8"));
    const merged = mergeEnrichments(stripped, enrichments);
    const abcd = merged.candidates.find((c) => c.symbol === "ABCD");
    expect(abcd?.currentMorningVolume).toBe(5_000_000);
    expect(abcd?.country).toBe("US");
    expect(abcd?.baselinePrice0700).toBe("3.50");
    expect(abcd?.catalysts.length).toBeGreaterThan(0);

    const report = buildShortlist(merged, {}, { nowLocalHHmm: "09:10" });
    expect(report.items.some((i) => i.symbol === "ABCD" && i.action === "BUY_LIMIT_IF_IN_WINDOW")).toBe(true);
  });

  it("parses symbol detail HTML into enrichment fields", async () => {
    const html = await readFile("fixtures/browser-research/sample-symbol-detail.html", "utf8");
    const enrichment = parseSymbolEnrichmentHtml(html, {
      symbol: "ABCD",
      source: "fixture:detail",
    });
    expect(enrichment.currentMorningVolume).toBe(5_000_000);
    expect(enrichment.threeMonthAverageDailyVolume).toBe(50_000);
    expect(enrichment.country).toBe("US");
    expect(enrichment.baselinePrice0700).toBe("3.50");
    expect(enrichment.peakPrice).toBe("9.00");
    expect(enrichment.catalysts?.[0]?.kind).toBe("issuer-release");
  });

  it("captures symbol enrichment via Playwright from local detail page", async () => {
    const fileUrl = pathToFileURL(resolve("fixtures/browser-research/sample-symbol-detail.html")).href;
    const rows = await captureSymbolEnrichments({
      targets: [{ symbol: "ABCD", url: fileUrl }],
      headless: true,
    });
    expect(rows[0]?.symbol.toUpperCase()).toBe("ABCD");
    expect(rows[0]?.country).toBe("US");
    expect(rows[0]?.baselinePrice0700).toBe("3.50");
  }, 60_000);
});
