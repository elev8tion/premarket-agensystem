import { describe, expect, it } from "vitest";
import {
  calculateMomentumEntry,
  decayedProfitTarget,
  interpolateLowRunDip,
  loadStrategyConfig,
  parsePercent,
  qualifyCandidate,
} from "../packages/strategy/src/index.js";

const config = loadStrategyConfig();

describe("qualification", () => {
  it("requires unusual volume > 1x ADV", () => {
    const decision = qualifyCandidate({
      symbol: "AAA",
      currentPrice: "5.00",
      currentMorningVolume: 100,
      threeMonthAverageDailyVolume: 100,
      country: "US",
      catalysts: [{ kind: "issuer-release", headline: "x", source: "y", publishedAt: "2026-07-27T08:00:00Z" }],
    }, config);
    expect(decision.status).toBe("REJECTED");
    if (decision.status === "REJECTED") expect(decision.code).toBe("VOLUME_NOT_UNUSUAL");
  });

  it("rejects high-risk country without independent confirmation", () => {
    const decision = qualifyCandidate({
      symbol: "BBB",
      currentPrice: "6.00",
      currentMorningVolume: 10_000,
      threeMonthAverageDailyVolume: 100,
      country: "China",
      catalysts: [{ kind: "issuer-release", headline: "x", source: "y", publishedAt: "2026-07-27T08:00:00Z" }],
    }, config);
    expect(decision.status).toBe("REJECTED");
    if (decision.status === "REJECTED") expect(decision.code).toBe("HIGH_RISK_COUNTRY_UNCONFIRMED");
  });

  it("qualifies preferred volume safe-country names", () => {
    const decision = qualifyCandidate({
      symbol: "CCC",
      currentPrice: "6.00",
      currentMorningVolume: 50_000,
      threeMonthAverageDailyVolume: 100,
      country: "US",
      catalysts: [{ kind: "issuer-release", headline: "x", source: "y", publishedAt: "2026-07-27T08:00:00Z" }],
    }, config);
    expect(decision.status).toBe("QUALIFIED");
    if (decision.status === "QUALIFIED") {
      expect(decision.preferredVolume).toBe(true);
      expect(decision.priceTier).toBe("stable");
    }
  });
});

describe("momentum entry math", () => {
  it("uses high-run 25% dip from peak", () => {
    const plan = calculateMomentumEntry({
      symbol: "ABCD",
      baselinePrice0700: "3.50",
      peakPrice: "9.00",
    }, config);
    expect(plan.status).toBe("HIGH_MOMENTUM_ENTRY");
    if (plan.status !== "REJECTED") {
      // 9 * 0.75 = 6.75
      expect(plan.buyLimit).toBe("6.75");
      expect(plan.profitTargetPercent).toBe("20%");
      expect(plan.gainBaseline).toBe("07:00");
    }
  });

  it("interpolates low-run dip between 10% and 15%", () => {
    const atLow = interpolateLowRunDip(parsePercent("50"), config);
    const nearHigh = interpolateLowRunDip(parsePercent("99.999"), config);
    expect(atLow).toBe(parsePercent("10"));
    expect(nearHigh > atLow).toBe(true);
    expect(nearHigh <= parsePercent("15")).toBe(true);

    const plan = calculateMomentumEntry({
      symbol: "EFGH",
      baselinePrice0700: "2.00",
      peakPrice: "3.40",
    }, config);
    expect(plan.status).toBe("LOW_MOMENTUM_ENTRY");
  });

  it("rejects gains below low threshold", () => {
    const plan = calculateMomentumEntry({
      symbol: "LOW",
      baselinePrice0700: "10.00",
      peakPrice: "14.00",
    }, config);
    expect(plan.status).toBe("REJECTED");
  });

  it("decays profit target after trigger", () => {
    const initial = parsePercent("20");
    const before = decayedProfitTarget(initial, 14, 15);
    expect(before.label).toBe("TARGET_UNCHANGED");
    const at = decayedProfitTarget(initial, 15, 15);
    expect(at.label).toBe("PROFIT_TARGET_REDUCED");
    expect(at.target).toBe(parsePercent("18"));
    const later = decayedProfitTarget(initial, 25, 15);
    expect(later.target).toBe(0n);
  });
});
