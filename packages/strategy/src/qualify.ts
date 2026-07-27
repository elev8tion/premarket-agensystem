import type { StrategyConfig } from "./config.js";
import { parseMoney, type Money } from "./money.js";

export type CatalystEvidence = {
  kind: "issuer-release" | "regulatory-filing" | "exchange-announcement" | "wire-confirmation" | "other";
  headline: string;
  source: string;
  publishedAt: string; // ISO or local timestamp string from research packet
  url?: string;
  independentConfirmation?: boolean;
};

export type CandidateInput = {
  symbol: string;
  preMarketGainPercent?: string | number;
  currentPrice: string | number;
  currentMorningVolume: number;
  threeMonthAverageDailyVolume: number;
  country: string;
  headquartersCountry?: string;
  catalysts: CatalystEvidence[];
  researchNotes?: string[];
};

export type QualificationDecision =
  | {
      status: "QUALIFIED";
      symbol: string;
      volumeRatio: number;
      preferredVolume: boolean;
      priceTier: "stable" | "higher-volatility";
      countryClass: "safe" | "high-risk-confirmed";
      catalyst: CatalystEvidence;
      reasons: string[];
    }
  | {
      status: "REJECTED";
      symbol: string;
      reason: string;
      code:
        | "MISSING_VOLUME"
        | "VOLUME_NOT_UNUSUAL"
        | "NO_CATALYST"
        | "HIGH_RISK_COUNTRY_UNCONFIRMED"
        | "UNSUPPORTED_COUNTRY"
        | "PRICE_BELOW_FLOOR"
        | "MISSING_PRICE";
      volumeRatio?: number;
    };

function normalizeCountry(value: string): string {
  return value.trim().toUpperCase();
}

function countryBucket(country: string, config: StrategyConfig): "safe" | "high-risk" | "unsupported" {
  const c = normalizeCountry(country);
  const safe = config.SAFE_COUNTRIES.map(normalizeCountry);
  const high = config.HIGH_RISK_COUNTRIES.map(normalizeCountry);
  // accept common aliases
  const aliases: Record<string, string> = {
    USA: "US",
    "UNITED STATES": "US",
    "UNITED KINGDOM": "UK",
    GB: "UK",
    GBR: "UK",
    CA: "Canada",
    CAN: "Canada",
    CN: "China",
    CHN: "China",
  };
  const resolved = aliases[c] ?? c;
  if (safe.map(normalizeCountry).includes(normalizeCountry(resolved))) return "safe";
  if (high.map(normalizeCountry).includes(normalizeCountry(resolved))) return "high-risk";
  // also match original list case-insensitively with aliases applied to list
  if (safe.some((s) => normalizeCountry(s) === normalizeCountry(resolved))) return "safe";
  if (high.some((s) => normalizeCountry(s) === normalizeCountry(resolved))) return "high-risk";
  return "unsupported";
}

function hasOfficialCatalyst(catalysts: CatalystEvidence[]): CatalystEvidence | undefined {
  return catalysts.find((c) =>
    c.kind === "issuer-release" || c.kind === "regulatory-filing" || c.kind === "exchange-announcement",
  );
}

export function qualifyCandidate(input: CandidateInput, config: StrategyConfig): QualificationDecision {
  const symbol = input.symbol.trim().toUpperCase();
  if (!(input.threeMonthAverageDailyVolume > 0) || !(input.currentMorningVolume >= 0)) {
    return { status: "REJECTED", symbol, reason: "Missing or invalid volume inputs", code: "MISSING_VOLUME" };
  }
  const volumeRatio = input.currentMorningVolume / input.threeMonthAverageDailyVolume;
  // Mandatory unusual volume: ratio > 1
  if (!(volumeRatio > 1)) {
    return {
      status: "REJECTED",
      symbol,
      reason: `volume_ratio=${volumeRatio.toFixed(4)} is not > 1`,
      code: "VOLUME_NOT_UNUSUAL",
      volumeRatio,
    };
  }

  let price: Money;
  try {
    price = parseMoney(input.currentPrice);
  } catch {
    return { status: "REJECTED", symbol, reason: "Missing or invalid price", code: "MISSING_PRICE" };
  }
  if (price < config.VOLATILE_PRICE_FLOOR) {
    return {
      status: "REJECTED",
      symbol,
      reason: `Price below VOLATILE_PRICE_FLOOR`,
      code: "PRICE_BELOW_FLOOR",
      volumeRatio,
    };
  }

  const origin = input.country || input.headquartersCountry || "";
  const bucket = countryBucket(origin, config);
  const official = hasOfficialCatalyst(input.catalysts);
  if (!official) {
    return {
      status: "REJECTED",
      symbol,
      reason: "No official catalyst (issuer release, filing, or exchange announcement)",
      code: "NO_CATALYST",
      volumeRatio,
    };
  }

  if (bucket === "unsupported") {
    return {
      status: "REJECTED",
      symbol,
      reason: `Unsupported country '${origin}'`,
      code: "UNSUPPORTED_COUNTRY",
      volumeRatio,
    };
  }

  if (bucket === "high-risk") {
    const confirmed = input.catalysts.some((c) => c.independentConfirmation === true)
      || (official.independentConfirmation === true);
    if (!confirmed) {
      return {
        status: "REJECTED",
        symbol,
        reason: "HIGH_RISK_COUNTRY_UNCONFIRMED",
        code: "HIGH_RISK_COUNTRY_UNCONFIRMED",
        volumeRatio,
      };
    }
  }

  const preferredVolume = volumeRatio >= config.MIN_VOLUME_MULTIPLIER;
  const priceTier = price >= config.STABLE_PRICE_FLOOR ? "stable" : "higher-volatility";
  const countryClass = bucket === "safe" ? "safe" : "high-risk-confirmed";
  const reasons = [
    `volume_ratio=${volumeRatio.toFixed(4)}`,
    preferredVolume ? "PREFERRED_VOLUME" : "unusual-volume-only",
    `price_tier=${priceTier}`,
    `country=${countryClass}`,
    `catalyst=${official.kind}`,
  ];

  return {
    status: "QUALIFIED",
    symbol,
    volumeRatio,
    preferredVolume,
    priceTier,
    countryClass,
    catalyst: official,
    reasons,
  };
}
