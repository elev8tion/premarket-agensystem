import defaults from "../../../config/strategy.defaults.json" with { type: "json" };
import { parseMoney, parsePercent, type Money, type Percent } from "./money.js";

export type StrategyConfig = {
  schemaVersion: 1;
  operatingMode: "manual-shortlist";
  executionMode: "human-places-orders";
  dataMode: "browser-research";
  SCAN_START_TIME: string;
  SCAN_INTERVAL_MINUTES: number;
  TOP_N_GAINERS: number;
  MIN_VOLUME_MULTIPLIER: number;
  STABLE_PRICE_FLOOR: Money;
  VOLATILE_PRICE_FLOOR: Money;
  SAFE_COUNTRIES: string[];
  HIGH_RISK_COUNTRIES: string[];
  INITIAL_SPIKE_TIME: string;
  DIP_BUY_WINDOW_START: string;
  DIP_BUY_WINDOW_END: string;
  HIGH_RUN_THRESHOLD: Percent;
  HIGH_RUN_DIP_TARGET: Percent;
  HIGH_RUN_PROFIT_TARGET: Percent;
  LOW_RUN_THRESHOLD: Percent;
  LOW_RUN_DIP_TARGET: [Percent, Percent];
  LOW_RUN_PROFIT_TARGET: Percent;
  PROFIT_DECAY_TRIGGER_MINUTES: number;
  GAIN_BASELINE_TIME: "07:00";
  PRIMARY_EXCHANGE_TIMEZONE: string;
  TICK_SIZE_AT_OR_ABOVE_ONE: Money;
  TICK_SIZE_BELOW_ONE: Money;
};

export type StrategyConfigInput = {
  schemaVersion?: number;
  operatingMode?: string;
  executionMode?: string;
  dataMode?: string;
  SCAN_START_TIME?: string;
  SCAN_INTERVAL_MINUTES?: number;
  TOP_N_GAINERS?: number;
  MIN_VOLUME_MULTIPLIER?: number;
  STABLE_PRICE_FLOOR?: string | number;
  VOLATILE_PRICE_FLOOR?: string | number;
  SAFE_COUNTRIES?: string[];
  HIGH_RISK_COUNTRIES?: string[];
  INITIAL_SPIKE_TIME?: string;
  DIP_BUY_WINDOW_START?: string;
  DIP_BUY_WINDOW_END?: string;
  HIGH_RUN_THRESHOLD?: string | number;
  HIGH_RUN_DIP_TARGET?: string | number;
  HIGH_RUN_PROFIT_TARGET?: string | number;
  LOW_RUN_THRESHOLD?: string | number;
  LOW_RUN_DIP_TARGET?: [string | number, string | number] | (string | number)[];
  LOW_RUN_PROFIT_TARGET?: string | number;
  PROFIT_DECAY_TRIGGER_MINUTES?: number;
  GAIN_BASELINE_TIME?: string;
  PRIMARY_EXCHANGE_TIMEZONE?: string;
  TICK_SIZE_AT_OR_ABOVE_ONE?: string | number;
  TICK_SIZE_BELOW_ONE?: string | number;
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function requireTime(label: string, value: string): string {
  if (!TIME_RE.test(value)) throw new Error(`${label} must be HH:mm, got ${value}`);
  return value;
}

function minutes(value: string): number {
  const match = TIME_RE.exec(value);
  if (!match) throw new Error(`Invalid time ${value}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

export function loadStrategyConfig(overrides: StrategyConfigInput = {}): StrategyConfig {
  const raw = { ...defaults, ...overrides } as StrategyConfigInput & typeof defaults;
  const config: StrategyConfig = {
    schemaVersion: 1,
    operatingMode: "manual-shortlist",
    executionMode: "human-places-orders",
    dataMode: "browser-research",
    SCAN_START_TIME: requireTime("SCAN_START_TIME", String(raw.SCAN_START_TIME)),
    SCAN_INTERVAL_MINUTES: Number(raw.SCAN_INTERVAL_MINUTES),
    TOP_N_GAINERS: Number(raw.TOP_N_GAINERS),
    MIN_VOLUME_MULTIPLIER: Number(raw.MIN_VOLUME_MULTIPLIER),
    STABLE_PRICE_FLOOR: parseMoney(raw.STABLE_PRICE_FLOOR),
    VOLATILE_PRICE_FLOOR: parseMoney(raw.VOLATILE_PRICE_FLOOR),
    SAFE_COUNTRIES: [...raw.SAFE_COUNTRIES],
    HIGH_RISK_COUNTRIES: [...raw.HIGH_RISK_COUNTRIES],
    INITIAL_SPIKE_TIME: requireTime("INITIAL_SPIKE_TIME", String(raw.INITIAL_SPIKE_TIME)),
    DIP_BUY_WINDOW_START: requireTime("DIP_BUY_WINDOW_START", String(raw.DIP_BUY_WINDOW_START)),
    DIP_BUY_WINDOW_END: requireTime("DIP_BUY_WINDOW_END", String(raw.DIP_BUY_WINDOW_END)),
    HIGH_RUN_THRESHOLD: parsePercent(raw.HIGH_RUN_THRESHOLD),
    HIGH_RUN_DIP_TARGET: parsePercent(raw.HIGH_RUN_DIP_TARGET),
    HIGH_RUN_PROFIT_TARGET: parsePercent(raw.HIGH_RUN_PROFIT_TARGET),
    LOW_RUN_THRESHOLD: parsePercent(raw.LOW_RUN_THRESHOLD),
    LOW_RUN_DIP_TARGET: [
      parsePercent(raw.LOW_RUN_DIP_TARGET[0]),
      parsePercent(raw.LOW_RUN_DIP_TARGET[1]),
    ],
    LOW_RUN_PROFIT_TARGET: parsePercent(raw.LOW_RUN_PROFIT_TARGET),
    PROFIT_DECAY_TRIGGER_MINUTES: Number(raw.PROFIT_DECAY_TRIGGER_MINUTES),
    GAIN_BASELINE_TIME: "07:00",
    PRIMARY_EXCHANGE_TIMEZONE: String(raw.PRIMARY_EXCHANGE_TIMEZONE),
    TICK_SIZE_AT_OR_ABOVE_ONE: parseMoney(raw.TICK_SIZE_AT_OR_ABOVE_ONE),
    TICK_SIZE_BELOW_ONE: parseMoney(raw.TICK_SIZE_BELOW_ONE),
  };

  if (!Number.isInteger(config.SCAN_INTERVAL_MINUTES) || config.SCAN_INTERVAL_MINUTES <= 0) {
    throw new Error("SCAN_INTERVAL_MINUTES must be a positive integer");
  }
  if (!Number.isInteger(config.TOP_N_GAINERS) || config.TOP_N_GAINERS <= 0) {
    throw new Error("TOP_N_GAINERS must be a positive integer");
  }
  if (!(config.MIN_VOLUME_MULTIPLIER > 0)) throw new Error("MIN_VOLUME_MULTIPLIER must be > 0");
  if (config.VOLATILE_PRICE_FLOOR <= 0n) throw new Error("VOLATILE_PRICE_FLOOR must be > 0");
  if (config.STABLE_PRICE_FLOOR < config.VOLATILE_PRICE_FLOOR) {
    throw new Error("STABLE_PRICE_FLOOR must be >= VOLATILE_PRICE_FLOOR");
  }
  if (config.LOW_RUN_THRESHOLD <= 0n || config.HIGH_RUN_THRESHOLD <= config.LOW_RUN_THRESHOLD) {
    throw new Error("Thresholds must satisfy 0 < LOW_RUN_THRESHOLD < HIGH_RUN_THRESHOLD");
  }
  if (config.LOW_RUN_DIP_TARGET[0] > config.LOW_RUN_DIP_TARGET[1]) {
    throw new Error("LOW_RUN_DIP_TARGET must be [low, high]");
  }
  if (minutes(config.DIP_BUY_WINDOW_START) > minutes(config.DIP_BUY_WINDOW_END)) {
    throw new Error("DIP_BUY_WINDOW_START must be <= DIP_BUY_WINDOW_END");
  }
  if (config.PROFIT_DECAY_TRIGGER_MINUTES <= 0) {
    throw new Error("PROFIT_DECAY_TRIGGER_MINUTES must be > 0");
  }
  // Requirement 38: baseline fixed at 07:00 independent of SCAN_START_TIME
  if (config.GAIN_BASELINE_TIME !== "07:00") {
    throw new Error("GAIN_BASELINE_TIME is fixed at 07:00");
  }
  return config;
}

export function emitCanonicalConfig(config: StrategyConfig): string {
  const money = (value: Money) => {
    const whole = value / 1_000_000n;
    const frac = (value % 1_000_000n).toString().padStart(6, "0").slice(0, 2);
    return `${whole.toString()}.${frac}`;
  };
  const pct = (value: Percent) => `${(value / 1_000_000n).toString()}%`;
  const parts = [
    `SCAN_START_TIME=${config.SCAN_START_TIME}`,
    `SCAN_INTERVAL_MINUTES=${config.SCAN_INTERVAL_MINUTES}`,
    `TOP_N_GAINERS=${config.TOP_N_GAINERS}`,
    `MIN_VOLUME_MULTIPLIER=${config.MIN_VOLUME_MULTIPLIER}`,
    `STABLE_PRICE_FLOOR=${money(config.STABLE_PRICE_FLOOR)}`,
    `VOLATILE_PRICE_FLOOR=${money(config.VOLATILE_PRICE_FLOOR)}`,
    `SAFE_COUNTRIES=[${config.SAFE_COUNTRIES.join(",")}]`,
    `HIGH_RISK_COUNTRIES=[${config.HIGH_RISK_COUNTRIES.join(",")}]`,
    `INITIAL_SPIKE_TIME=${config.INITIAL_SPIKE_TIME}`,
    `DIP_BUY_WINDOW_START=${config.DIP_BUY_WINDOW_START}`,
    `DIP_BUY_WINDOW_END=${config.DIP_BUY_WINDOW_END}`,
    `HIGH_RUN_THRESHOLD=${pct(config.HIGH_RUN_THRESHOLD)}`,
    `HIGH_RUN_DIP_TARGET=${pct(config.HIGH_RUN_DIP_TARGET)}`,
    `HIGH_RUN_PROFIT_TARGET=${pct(config.HIGH_RUN_PROFIT_TARGET)}`,
    `LOW_RUN_THRESHOLD=${pct(config.LOW_RUN_THRESHOLD)}`,
    `LOW_RUN_DIP_TARGET=[${pct(config.LOW_RUN_DIP_TARGET[0])},${pct(config.LOW_RUN_DIP_TARGET[1])}]`,
    `LOW_RUN_PROFIT_TARGET=${pct(config.LOW_RUN_PROFIT_TARGET)}`,
    `PROFIT_DECAY_TRIGGER_MINUTES=${config.PROFIT_DECAY_TRIGGER_MINUTES}`,
  ];
  return `CONFIG_VALID ${parts.join(";")}`;
}

export function isWithinEntryWindow(localTimeHHmm: string, config: StrategyConfig): boolean {
  requireTime("brokerTime", localTimeHHmm);
  const t = minutes(localTimeHHmm);
  return t >= minutes(config.DIP_BUY_WINDOW_START) && t <= minutes(config.DIP_BUY_WINDOW_END);
}
