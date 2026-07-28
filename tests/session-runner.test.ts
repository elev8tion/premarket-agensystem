import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadBrowserResearchPacket,
  mergeEnrichments,
  runSession,
  type BrowserResearchPacket,
} from "../packages/browser-ingest/src/index.js";

describe("session runner", () => {
  it("runs one fixture cycle and writes artifacts", async () => {
    const root = await mkdtemp(join(tmpdir(), "pm-session-"));
    try {
      const base = await loadBrowserResearchPacket("fixtures/browser-research/sample-session.json");
      const enrichments = JSON.parse(
        await readFile("fixtures/browser-research/sample-enrichments.json", "utf8"),
      );
      // Use sample packet via injected capture so we don't depend on live sites
      const results = await runSession({
        once: true,
        fixtureMode: true,
        sourceId: "local-fixture-gainers",
        date: "2026-07-27",
        nowLocalHHmm: "09:10",
        skipEnrich: false,
        artifactRoot: root,
        deps: {
          capture: async () => base,
          enrich: async (packet) => {
            const merged = mergeEnrichments(packet, enrichments);
            return {
              packet: merged,
              gaps: [],
              notes: ["test-enrich"],
            };
          },
        },
      });

      expect(results).toHaveLength(1);
      const cycle = results[0]!;
      expect(cycle.report.executionMode).toBe("human-places-orders");
      const html = await readFile(cycle.paths.shortlistHtml, "utf8");
      expect(html).toContain("You place the trade");
      const packet = JSON.parse(await readFile(cycle.paths.packet, "utf8")) as BrowserResearchPacket;
      expect(packet.gainers.length).toBeGreaterThan(0);
      const log = await readFile(cycle.paths.runLog, "utf8");
      expect(log).toContain("execution=human-places-orders");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("marks outside-window rows as WATCH not BUY", async () => {
    const root = await mkdtemp(join(tmpdir(), "pm-session-"));
    try {
      const base = await loadBrowserResearchPacket("fixtures/browser-research/sample-session.json");
      const results = await runSession({
        once: true,
        date: "2026-07-27",
        nowLocalHHmm: "08:00",
        skipEnrich: true,
        artifactRoot: root,
        deps: {
          capture: async () => base,
        },
      });
      const buy = results[0]!.report.items.filter((i) => i.action === "BUY_LIMIT_IF_IN_WINDOW");
      expect(buy).toHaveLength(0);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
