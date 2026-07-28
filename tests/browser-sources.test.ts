import { describe, expect, it } from "vitest";
import {
  assertBrowserSourcesConfig,
  loadBrowserSourcesConfig,
  resolveDefaultGainersSource,
} from "../packages/browser-ingest/src/index.js";

describe("browser sources config", () => {
  it("loads defaults and resolves stockanalysis default", async () => {
    const config = await loadBrowserSourcesConfig();
    expect(config.schemaVersion).toBe(1);
    const source = resolveDefaultGainersSource(config);
    expect(source.id).toBe("stockanalysis-premarket-gainers");
    expect(source.url).toContain("stockanalysis.com");
    expect(source.fixtureHtmlPath).toBeTruthy();
  });

  it("fails closed on bad schema", () => {
    expect(() => assertBrowserSourcesConfig({ schemaVersion: 2 })).toThrow(/schemaVersion/);
  });
});
