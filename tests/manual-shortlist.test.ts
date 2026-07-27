import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { buildShortlist, formatShortlistText } from "../packages/manual-desk/src/index.js";

describe("manual shortlist desk", () => {
  it("builds operator shortlist from browser research packet", async () => {
    const packet = JSON.parse(await readFile("fixtures/browser-research/sample-session.json", "utf8"));
    const report = buildShortlist(packet, {}, { nowLocalHHmm: "09:10" });
    expect(report.executionMode).toBe("human-places-orders");
    expect(report.dataMode).toBe("browser-research");
    expect(report.configLine.startsWith("CONFIG_VALID ")).toBe(true);
    expect(report.scan.selected).toContain("ABCD");

    const abcd = report.items.find((item) => item.symbol === "ABCD");
    expect(abcd?.action).toBe("BUY_LIMIT_IF_IN_WINDOW");
    expect(abcd?.momentum && abcd.momentum.status !== "REJECTED" ? abcd.momentum.buyLimit : null).toBe("6.75");

    const rejectedNotes = report.rejected.map((item) => item.operatorNote + " " + (item.qualification.status === "REJECTED" ? item.qualification.code : item.momentum && item.momentum.status === "REJECTED" ? item.momentum.reason : ""));
    expect(rejectedNotes.some((n) => n.includes("LOW_RUN_THRESHOLD"))).toBe(true); // IJKL
    expect(rejectedNotes.some((n) => n.includes("PRICE_BELOW_FLOOR"))).toBe(true); // MNOP
    expect(rejectedNotes.some((n) => n.includes("HIGH_RISK_COUNTRY_UNCONFIRMED"))).toBe(true); // QRST

    const text = formatShortlistText(report);
    expect(text).toContain("you place trades");
    expect(text).toContain("ABCD");
  });

  it("marks plans as WATCH outside the entry window", async () => {
    const packet = JSON.parse(await readFile("fixtures/browser-research/sample-session.json", "utf8"));
    const report = buildShortlist(packet, {}, { nowLocalHHmm: "08:00" });
    const abcd = report.items.find((item) => item.symbol === "ABCD");
    expect(abcd?.action).toBe("WATCH");
  });
});
