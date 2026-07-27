import { describe, expect, it } from "vitest";
import { emitCanonicalConfig, loadStrategyConfig } from "../packages/strategy/src/index.js";

describe("strategy config", () => {
  it("emits every default exactly", () => {
    const config = loadStrategyConfig();
    const line = emitCanonicalConfig(config);
    expect(line).toBe(
      "CONFIG_VALID SCAN_START_TIME=07:00;SCAN_INTERVAL_MINUTES=15;TOP_N_GAINERS=20;MIN_VOLUME_MULTIPLIER=50;STABLE_PRICE_FLOOR=5.00;VOLATILE_PRICE_FLOOR=1.00;SAFE_COUNTRIES=[US,UK,Canada];HIGH_RISK_COUNTRIES=[China];INITIAL_SPIKE_TIME=07:30;DIP_BUY_WINDOW_START=09:00;DIP_BUY_WINDOW_END=09:28;HIGH_RUN_THRESHOLD=100%;HIGH_RUN_DIP_TARGET=25%;HIGH_RUN_PROFIT_TARGET=20%;LOW_RUN_THRESHOLD=50%;LOW_RUN_DIP_TARGET=[10%,15%];LOW_RUN_PROFIT_TARGET=10%;PROFIT_DECAY_TRIGGER_MINUTES=15",
    );
  });

  it("rejects contradictory windows", () => {
    expect(() => loadStrategyConfig({ DIP_BUY_WINDOW_START: "09:30", DIP_BUY_WINDOW_END: "09:00" })).toThrow(/DIP_BUY_WINDOW/);
  });

  it("keeps gain baseline fixed at 07:00", () => {
    const config = loadStrategyConfig({ SCAN_START_TIME: "06:30" });
    expect(config.GAIN_BASELINE_TIME).toBe("07:00");
    expect(config.SCAN_START_TIME).toBe("06:30");
  });
});
