import {
  calculateMomentumEntry,
  calculateProfitExit,
  emitCanonicalConfig,
  isWithinEntryWindow,
  loadStrategyConfig,
  parsePercent,
  qualifyCandidate,
  type StrategyConfig,
  type StrategyConfigInput,
} from "../../strategy/src/index.js";
import {
  assertBrowserResearchPacket,
  rankGainers,
  type BrowserResearchPacket,
} from "../../browser-ingest/src/index.js";

export type ShortlistItem = {
  symbol: string;
  qualification: ReturnType<typeof qualifyCandidate>;
  momentum?: ReturnType<typeof calculateMomentumEntry>;
  suggestedSellLimit?: string;
  entryWindow: { start: string; end: string };
  action: "WATCH" | "BUY_LIMIT_IF_IN_WINDOW" | "REJECT";
  operatorNote: string;
};

export type ShortlistReport = {
  label: string;
  configLine: string;
  operatingMode: "manual-shortlist";
  executionMode: "human-places-orders";
  dataMode: "browser-research";
  scan: {
    selected: string[];
    timestamps: string[];
  };
  items: ShortlistItem[];
  rejected: ShortlistItem[];
};

export function buildShortlist(
  packetInput: unknown,
  configOverrides: StrategyConfigInput = {},
  options: { nowLocalHHmm?: string } = {},
): ShortlistReport {
  const config = loadStrategyConfig(configOverrides);
  const packet = assertBrowserResearchPacket(packetInput);
  const gainers = rankGainers(packet, config.TOP_N_GAINERS);
  const selected = gainers.map((g) => g.symbol.toUpperCase());
  const timestamps = [...new Set(gainers.map((g) => g.observedAt))];
  const bySymbol = new Map(packet.candidates.map((c) => [c.symbol.toUpperCase(), c]));

  const items: ShortlistItem[] = [];
  const rejected: ShortlistItem[] = [];

  for (const symbol of selected) {
    const row = bySymbol.get(symbol);
    if (!row) {
      rejected.push({
        symbol,
        qualification: {
          status: "REJECTED",
          symbol,
          reason: "Present in gainers list but missing candidate research row",
          code: "NO_CATALYST",
        },
        entryWindow: { start: config.DIP_BUY_WINDOW_START, end: config.DIP_BUY_WINDOW_END },
        action: "REJECT",
        operatorNote: "Browser packet incomplete for this symbol",
      });
      continue;
    }

    const qualification = qualifyCandidate({
      symbol: row.symbol,
      currentPrice: row.currentPrice,
      currentMorningVolume: row.currentMorningVolume,
      threeMonthAverageDailyVolume: row.threeMonthAverageDailyVolume,
      country: row.country,
      catalysts: row.catalysts,
      ...(row.headquartersCountry !== undefined ? { headquartersCountry: row.headquartersCountry } : {}),
      ...(row.researchNotes !== undefined ? { researchNotes: row.researchNotes } : {}),
    }, config);

    if (qualification.status === "REJECTED") {
      rejected.push({
        symbol,
        qualification,
        entryWindow: { start: config.DIP_BUY_WINDOW_START, end: config.DIP_BUY_WINDOW_END },
        action: "REJECT",
        operatorNote: qualification.reason,
      });
      continue;
    }

    if (!row.baselinePrice0700 || !row.peakPrice) {
      items.push({
        symbol,
        qualification,
        entryWindow: { start: config.DIP_BUY_WINDOW_START, end: config.DIP_BUY_WINDOW_END },
        action: "WATCH",
        operatorNote: "Qualified filters; need 07:00 baseline and peak prices before entry math",
      });
      continue;
    }

    const momentum = calculateMomentumEntry({
      symbol,
      baselinePrice0700: row.baselinePrice0700,
      peakPrice: row.peakPrice,
    }, config);

    if (momentum.status === "REJECTED") {
      rejected.push({
        symbol,
        qualification,
        momentum,
        entryWindow: { start: config.DIP_BUY_WINDOW_START, end: config.DIP_BUY_WINDOW_END },
        action: "REJECT",
        operatorNote: momentum.reason,
      });
      continue;
    }

    const profit = parsePercent(momentum.profitTargetPercent);
    const suggestedSellLimit = calculateProfitExit(momentum.buyLimit, profit, config);
    const inWindow = options.nowLocalHHmm
      ? isWithinEntryWindow(options.nowLocalHHmm, config)
      : false;

    items.push({
      symbol,
      qualification,
      momentum,
      suggestedSellLimit,
      entryWindow: { start: config.DIP_BUY_WINDOW_START, end: config.DIP_BUY_WINDOW_END },
      action: inWindow ? "BUY_LIMIT_IF_IN_WINDOW" : "WATCH",
      operatorNote: inWindow
        ? `In window ${config.DIP_BUY_WINDOW_START}-${config.DIP_BUY_WINDOW_END}. You place the order. Buy limit ${momentum.buyLimit}, sell target ${suggestedSellLimit}.`
        : `Outside or unknown window. Plan only: buy limit ${momentum.buyLimit}, sell target ${suggestedSellLimit}, window ${config.DIP_BUY_WINDOW_START}-${config.DIP_BUY_WINDOW_END}.`,
    });
  }

  // preferred volume / stable price sort for operator view
  items.sort((a, b) => {
    const ap = a.qualification.status === "QUALIFIED" && a.qualification.preferredVolume ? 1 : 0;
    const bp = b.qualification.status === "QUALIFIED" && b.qualification.preferredVolume ? 1 : 0;
    if (bp !== ap) return bp - ap;
    const as = a.qualification.status === "QUALIFIED" && a.qualification.priceTier === "stable" ? 1 : 0;
    const bs = b.qualification.status === "QUALIFIED" && b.qualification.priceTier === "stable" ? 1 : 0;
    if (bs !== as) return bs - as;
    return a.symbol.localeCompare(b.symbol);
  });

  return {
    label: "SCAN_COMPLETE",
    configLine: emitCanonicalConfig(config),
    operatingMode: "manual-shortlist",
    executionMode: "human-places-orders",
    dataMode: "browser-research",
    scan: { selected, timestamps },
    items,
    rejected,
  };
}

export function formatShortlistText(report: ShortlistReport): string {
  const lines: string[] = [];
  lines.push(report.configLine);
  lines.push(`MODE execution=${report.executionMode}; data=${report.dataMode}`);
  lines.push(`${report.label} timestamps=[${report.scan.timestamps.join(",")}] selected=[${report.scan.selected.join(",")}]`);
  lines.push("");
  lines.push("## ACTIONABLE SHORTLIST (you place trades)");
  if (!report.items.length) lines.push("(none)");
  for (const item of report.items) {
    lines.push(`- ${item.symbol} [${item.action}]`);
    if (item.qualification.status === "QUALIFIED") {
      lines.push(`  qualify: ${item.qualification.reasons.join("; ")}`);
    }
    if (item.momentum && item.momentum.status !== "REJECTED") {
      lines.push(`  ${item.momentum.status} gain=${item.momentum.gainPercent} baseline=${item.momentum.baselinePrice} peak=${item.momentum.peakPrice}`);
      lines.push(`  buy_limit=${item.momentum.buyLimit} sell_target=${item.suggestedSellLimit} window=${item.entryWindow.start}-${item.entryWindow.end}`);
      lines.push(`  ${item.momentum.formula}`);
    }
    lines.push(`  note: ${item.operatorNote}`);
  }
  lines.push("");
  lines.push("## REJECTED");
  if (!report.rejected.length) lines.push("(none)");
  for (const item of report.rejected) {
    const code = item.qualification.status === "REJECTED" ? item.qualification.code : "REJECTED";
    const reason = item.qualification.status === "REJECTED" ? item.qualification.reason : item.operatorNote;
    lines.push(`- ${item.symbol} ${code}: ${reason}`);
  }
  return lines.join("\n");
}

export type { StrategyConfig, BrowserResearchPacket };
