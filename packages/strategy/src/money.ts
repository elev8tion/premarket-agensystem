/** Fixed-scale decimal helpers. Prices and percents use string inputs; internals use integer micros. */

export const MONEY_SCALE = 1_000_000n; // 6 decimal places
export const PERCENT_SCALE = 1_000_000n;

export type Money = bigint; // value * MONEY_SCALE
export type Percent = bigint; // percent points * PERCENT_SCALE (100% = 100 * PERCENT_SCALE)

export function parseMoney(input: string | number): Money {
  const text = String(input).trim();
  if (!/^-?\d+(\.\d+)?$/.test(text)) throw new Error(`Invalid money value: ${input}`);
  const negative = text.startsWith("-");
  const body = negative ? text.slice(1) : text;
  const dot = body.indexOf(".");
  const wholePart = dot === -1 ? body : body.slice(0, dot);
  const fracPart = dot === -1 ? "" : body.slice(dot + 1);
  const frac = (fracPart + "000000").slice(0, 6);
  const value = BigInt(wholePart) * MONEY_SCALE + BigInt(frac);
  return negative ? -value : value;
}

export function parsePercent(input: string | number): Percent {
  const text = String(input).trim().replace(/%$/, "");
  return parseMoney(text);
}

export function formatMoney(value: Money, decimals = 2): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / MONEY_SCALE;
  const frac = abs % MONEY_SCALE;
  const fracText = frac.toString().padStart(6, "0").slice(0, decimals).padEnd(decimals, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${fracText}`;
}

export function formatPercent(value: Percent, decimals = 2): string {
  if (decimals === 0) {
    const negative = value < 0n;
    const abs = negative ? -value : value;
    const whole = abs / MONEY_SCALE;
    return `${negative ? "-" : ""}${whole.toString()}%`;
  }
  return `${formatMoney(value, decimals)}%`;
}

/** base * (percent / 100) */
export function applyPercent(base: Money, percent: Percent): Money {
  return (base * percent) / (100n * PERCENT_SCALE);
}

/** (numerator / denominator) * 100 as percent points */
export function ratioAsPercent(numerator: Money, denominator: Money): Percent {
  if (denominator === 0n) throw new Error("Division by zero");
  return (numerator * 100n * PERCENT_SCALE) / denominator;
}

export function clamp(value: bigint, min: bigint, max: bigint): bigint {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundToTick(price: Money, tick: Money, mode: "nearest" | "down" | "up" = "nearest"): Money {
  if (tick <= 0n) throw new Error("Tick must be positive");
  if (mode === "down") return (price / tick) * tick;
  if (mode === "up") {
    const q = price / tick;
    return price % tick === 0n ? price : (q + 1n) * tick;
  }
  const q = price / tick;
  const rem = price % tick;
  if (rem * 2n >= tick) return (q + 1n) * tick;
  return q * tick;
}

export function tickForPrice(price: Money, atOrAboveOne: Money, belowOne: Money): Money {
  return price >= MONEY_SCALE ? atOrAboveOne : belowOne;
}
