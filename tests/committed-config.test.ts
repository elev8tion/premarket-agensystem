import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { validateRepositoryConfig } from "../packages/contracts/src/index.js";

async function load(path: string) { return JSON.parse(await readFile(path, "utf8")); }
async function committed() {
  const [providers, sources, exchanges, decisions, contributionPolicy] = await Promise.all([
    load("config/registries/providers.json"), load("config/registries/sources.json"), load("config/registries/exchanges.json"),
    load("config/decisions/integration-matrix.json"), load("config/contribution-policy.json"),
  ]);
  return { providers, sources, exchanges, decisions, contributionPolicy };
}

describe("committed Phase 0 configuration", () => {
  it("passes full validation while remaining paper-only and unselected", async () => {
    const config = await committed();
    const report = validateRepositoryConfig(config);
    expect(report.issues).toEqual([]);
    expect(report.valid).toBe(true);
    expect(report.ready).toBe(false);
    expect(config.decisions.operatingMode).toBe("paper-only");
    expect(config.decisions.decisions.every((decision: { status: string }) => decision.status === "unresolved")).toBe(true);
    expect(config.providers.entries.length).toBeGreaterThan(0);
    expect(config.sources.entries.length).toBeGreaterThan(0);
    expect(config.exchanges.entries.length).toBeGreaterThan(0);
    expect(config.providers.entries.every((entry: { status: string }) => entry.status === "candidate")).toBe(true);
    expect(config.sources.entries.every((entry: { status: string }) => entry.status === "candidate")).toBe(true);
    expect(config.exchanges.entries.every((entry: { status: string }) => entry.status === "candidate")).toBe(true);
  });

  it("is not ready until all five owner decisions are made", async () => {
    const report = validateRepositoryConfig(await committed(), { requireResolved: true });
    expect(report.ready).toBe(false);
    expect(report.issues.filter((item) => item.code === "readiness.decision.unresolved")).toHaveLength(5);
  });
});
