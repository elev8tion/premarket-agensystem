import type { StrategyConfig } from "./config.js";
import {
  applyPercent,
  clamp,
  formatMoney,
  formatPercent,
  parseMoney,
  ratioAsPercent,
  roundToTick,
  tickForPrice,
  type Money,
  type Percent,
  PERCENT_SCALE,
} from "./money.js";

export type MomentumInputs = {
  symbol: string;
  baselinePrice0700: string | number;
  peakPrice: string | number;
};

export type MomentumPlan =
  | {
      status: "HIGH_MOMENTUM_ENTRY" | "LOW_MOMENTUM_ENTRY";
      symbol: string;
      gainBaseline: "07:00";
      baselinePrice: string;
      peakPrice: string;
      gainPercent: string;
      band: "high" | "low";
      dipTargetPercent: string;
      buyLimit: string;
      profitTargetPercent: string;
      formula: string;
    }
  | {
      status: "REJECTED";
      symbol: string;
      reason: string;
      gainPercent?: string;
    };

/**
 * Linear interpolation of low-run dip target:
 * at LOW_RUN_THRESHOLD -> low endpoint
 * just below HIGH_RUN_THRESHOLD -> high endpoint
 */
export function interpolateLowRunDip(gainPercent: Percent, config: StrategyConfig): Percent {
  const [low, high] = config.LOW_RUN_DIP_TARGET;
  const span = config.HIGH_RUN_THRESHOLD - config.LOW_RUN_THRESHOLD;
  if (span <= 0n) return low;
  const progress = clamp(gainPercent - config.LOW_RUN_THRESHOLD, 0n, span - 1n);
  // low + progress/span * (high-low)
  return low + ((high - low) * progress) / span;
}

export function calculateMomentumEntry(input: MomentumInputs, config: StrategyConfig): MomentumPlan {
  const symbol = input.symbol.trim().toUpperCase();
  const baseline = parseMoney(input.baselinePrice0700);
  const peak = parseMoney(input.peakPrice);
  if (baseline <= 0n) {
    return { status: "REJECTED", symbol, reason: "baseline_price must be > 0" };
  }
  if (peak < baseline) {
    return {
      status: "REJECTED",
      symbol,
      reason: "peak_price below 07:00 baseline",
      gainPercent: formatPercent(ratioAsPercent(peak - baseline, baseline)),
    };
  }

  const gain = ratioAsPercent(peak - baseline, baseline);
  if (gain < config.LOW_RUN_THRESHOLD) {
    return {
      status: "REJECTED",
      symbol,
      reason: `gain ${formatPercent(gain)} below LOW_RUN_THRESHOLD`,
      gainPercent: formatPercent(gain),
    };
  }

  const highBand = gain >= config.HIGH_RUN_THRESHOLD;
  const dip: Percent = highBand ? config.HIGH_RUN_DIP_TARGET : interpolateLowRunDip(gain, config);
  const profit: Percent = highBand ? config.HIGH_RUN_PROFIT_TARGET : config.LOW_RUN_PROFIT_TARGET;
  const rawBuy = peak - applyPercent(peak, dip);
  const tick = tickForPrice(rawBuy, config.TICK_SIZE_AT_OR_ABOVE_ONE, config.TICK_SIZE_BELOW_ONE);
  const buyLimit = roundToTick(rawBuy, tick, "nearest");

  return {
    status: highBand ? "HIGH_MOMENTUM_ENTRY" : "LOW_MOMENTUM_ENTRY",
    symbol,
    gainBaseline: "07:00",
    baselinePrice: formatMoney(baseline, 2),
    peakPrice: formatMoney(peak, 2),
    gainPercent: formatPercent(gain, 2),
    band: highBand ? "high" : "low",
    dipTargetPercent: formatPercent(dip, 2),
    buyLimit: formatMoney(buyLimit, buyLimit < 1_000_000n ? 4 : 2),
    profitTargetPercent: formatPercent(profit, 0),
    formula: highBand
      ? `buy_limit=peak*(1-HIGH_RUN_DIP_TARGET)=${formatMoney(peak, 2)}*(1-${formatPercent(dip, 0)})`
      : `buy_limit=peak*(1-interpolated_LOW_RUN_DIP_TARGET)=${formatMoney(peak, 2)}*(1-${formatPercent(dip, 2)})`,
  };
}

export function calculateProfitExit(fillPrice: string | number, profitTargetPercent: Percent, config: StrategyConfig): string {
  const fill = parseMoney(fillPrice);
  const raw = fill + applyPercent(fill, profitTargetPercent);
  const tick = tickForPrice(raw, config.TICK_SIZE_AT_OR_ABOVE_ONE, config.TICK_SIZE_BELOW_ONE);
  return formatMoney(roundToTick(raw, tick, "nearest"), raw < 1_000_000n ? 4 : 2);
}

/** After trigger minutes, reduce target by 2 percentage points each subsequent minute, floor at 0. */
export function decayedProfitTarget(
  initialProfitPercent: Percent,
  elapsedMinutes: number,
  triggerMinutes: number,
): { target: Percent; label: "TARGET_UNCHANGED" | "PROFIT_TARGET_REDUCED"; reducedByPoints: number } {
  if (elapsedMinutes < triggerMinutes) {
    return { target: initialProfitPercent, label: "TARGET_UNCHANGED", reducedByPoints: 0 };
  }
  const steps = elapsedMinutes - triggerMinutes + 1; // at exact trigger, first 2pt reduction
  const reducedByPoints = Math.max(0, steps * 2);
  const reduced = initialProfitPercent - BigInt(reducedByPoints) * PERCENT_SCALE;
  return {
    target: reduced > 0n ? reduced : 0n,
    label: "PROFIT_TARGET_REDUCED",
    reducedByPoints,
  };
}
