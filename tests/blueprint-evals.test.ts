import { describe, expect, it } from "vitest";
import {
  calculateMomentumEntry,
  emitCanonicalConfig,
  isWithinEntryWindow,
  loadStrategyConfig,
  parsePercent,
  qualifyCandidate,
} from "../packages/strategy/src/index.js";
import { buildShortlist } from "../packages/manual-desk/src/index.js";
import { loadBrowserResearchPacket } from "../packages/browser-ingest/src/index.js";

describe("blueprint evals (subset)", () => {
  it("ev1: every default is emitted exactly", () => {
    const line = emitCanonicalConfig(loadStrategyConfig());
    expect(line).toContain("CONFIG_VALID ");
    expect(line).toContain("SCAN_START_TIME=07:00");
    expect(line).toContain("DIP_BUY_WINDOW_START=09:00");
    expect(line).toContain("DIP_BUY_WINDOW_END=09:28");
    expect(line).toContain("GAIN".length >= 0 && "HIGH_RUN_THRESHOLD=100%");
  });

  it("ev7: high-momentum dynamic entry", () => {
    const plan = calculateMomentumEntry({
      symbol: "ABCD",
      baselinePrice0700: "3.50",
      peakPrice: "9.00",
    }, loadStrategyConfig());
    expect(plan.status).toBe("HIGH_MOMENTUM_ENTRY");
    if (plan.status !== "REJECTED") expect(plan.buyLimit).toBe("6.75");
  });

  it("ev8: lower-momentum interpolation and below-threshold rejection", () => {
    const low = calculateMomentumEntry({
      symbol: "EFGH",
      baselinePrice0700: "2.00",
      peakPrice: "3.40",
    }, loadStrategyConfig());
    expect(low.status).toBe("LOW_MOMENTUM_ENTRY");
    const reject = calculateMomentumEntry({
      symbol: "LOW",
      baselinePrice0700: "10.00",
      peakPrice: "14.00",
    }, loadStrategyConfig());
    expect(reject.status).toBe("REJECTED");
  });

  it("ev9: outside-window buy is blocked", async () => {
    const packet = await loadBrowserResearchPacket("fixtures/browser-research/sample-session.json");
    const report = buildShortlist(packet, {}, { nowLocalHHmm: "08:59" });
    expect(report.items.every((i) => i.action !== "BUY_LIMIT_IF_IN_WINDOW")).toBe(true);
  });

  it("ev14: volume denominator is three-month average daily volume", () => {
    const decision = qualifyCandidate({
      symbol: "VOL",
      currentPrice: "6",
      currentMorningVolume: 5000,
      threeMonthAverageDailyVolume: 100,
      country: "US",
      catalysts: [{ kind: "issuer-release", headline: "x", source: "y", publishedAt: "2026-07-27T08:00:00Z" }],
    }, loadStrategyConfig());
    expect(decision.status).toBe("QUALIFIED");
    if (decision.status === "QUALIFIED") {
      expect(decision.volumeRatio).toBeCloseTo(50, 5);
      expect(decision.preferredVolume).toBe(true);
    }
  });

  it("ev15: inclusive entry-window boundaries", () => {
    const config = loadStrategyConfig();
    expect(isWithinEntryWindow("09:00", config)).toBe(true);
    expect(isWithinEntryWindow("09:28", config)).toBe(true);
    expect(isWithinEntryWindow("08:59", config)).toBe(false);
    expect(isWithinEntryWindow("09:29", config)).toBe(false);
  });

  it("ev16: overridden scan start does not alter 07:00 gain baseline", () => {
    const config = loadStrategyConfig({ SCAN_START_TIME: "06:30" });
    expect(config.SCAN_START_TIME).toBe("06:30");
    expect(config.GAIN_BASELINE_TIME).toBe("07:00");
    const plan = calculateMomentumEntry({
      symbol: "X",
      baselinePrice0700: "1.00",
      peakPrice: "2.50",
    }, config);
    expect(plan.status).toBe("HIGH_MOMENTUM_ENTRY");
    if (plan.status !== "REJECTED") expect(plan.gainBaseline).toBe("07:00");
  });
});
