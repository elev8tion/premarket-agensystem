/** What a browser agent must collect for one pre-market session. */

export type CapturePlan = {
  schemaVersion: 1;
  purpose: "premarket-research-packet";
  timezone: string;
  sessionLocalDate: string;
  targets: {
    gainers: {
      count: number;
      fields: string[];
      notes: string;
    };
    perSymbol: {
      fields: string[];
      catalystKinds: string[];
      notes: string;
    };
  };
  outputPath: string;
  outputSchemaRef: "BrowserResearchPacket";
};

export function buildCapturePlan(options: {
  sessionLocalDate: string;
  timezone?: string;
  topN?: number;
  outputPath?: string;
}): CapturePlan {
  return {
    schemaVersion: 1,
    purpose: "premarket-research-packet",
    timezone: options.timezone ?? "America/New_York",
    sessionLocalDate: options.sessionLocalDate,
    targets: {
      gainers: {
        count: options.topN ?? 20,
        fields: ["rank", "symbol", "preMarketGainPercent", "lastPrice", "source", "observedAt"],
        notes: "Rank by pre-market % gain descending. Capture source URL and observation time.",
      },
      perSymbol: {
        fields: [
          "symbol",
          "currentPrice",
          "currentMorningVolume",
          "threeMonthAverageDailyVolume",
          "country",
          "baselinePrice0700",
          "peakPrice",
          "catalysts",
          "sources",
        ],
        catalystKinds: ["issuer-release", "regulatory-filing", "exchange-announcement", "wire-confirmation", "other"],
        notes:
          "baselinePrice0700 is the primary-exchange local 07:00 price (fixed baseline). peakPrice is morning high so far. Prefer official catalysts.",
      },
    },
    outputPath: options.outputPath ?? `fixtures/browser-research/session-${options.sessionLocalDate}.json`,
    outputSchemaRef: "BrowserResearchPacket",
  };
}

export function formatCapturePlanMarkdown(plan: CapturePlan): string {
  return [
    `# Browser research capture plan`,
    ``,
    `- Date: ${plan.sessionLocalDate}`,
    `- Timezone: ${plan.timezone}`,
    `- Output: \`${plan.outputPath}\``,
    ``,
    `## 1. Top pre-market gainers (n=${plan.targets.gainers.count})`,
    `Fields: ${plan.targets.gainers.fields.join(", ")}`,
    plan.targets.gainers.notes,
    ``,
    `## 2. For each selected symbol`,
    `Fields: ${plan.targets.perSymbol.fields.join(", ")}`,
    `Catalyst kinds: ${plan.targets.perSymbol.catalystKinds.join(", ")}`,
    plan.targets.perSymbol.notes,
    ``,
    `## 3. Write packet`,
    `Save JSON matching BrowserResearchPacket and run:`,
    `\`\`\`sh`,
    `pnpm shortlist -- --packet ${plan.outputPath} --now HH:mm`,
    `\`\`\``,
  ].join("\n");
}
