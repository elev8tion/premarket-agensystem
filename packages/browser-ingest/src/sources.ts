import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export type GainersParserId = "generic-table";

export type GainersSourceConfig = {
  id: string;
  displayName: string;
  enabled: boolean;
  url: string;
  tableSelector?: string;
  parserId: GainersParserId;
  fallbackParserId?: GainersParserId;
  timeoutMs?: number;
  notes?: string;
  fixtureHtmlPath?: string;
};

export type SymbolPageTemplate = {
  id: string;
  enabled: boolean;
  urlTemplate: string;
  notes?: string;
};

export type BrowserSourcesConfig = {
  schemaVersion: 1;
  defaultGainersSourceId: string;
  gainersSources: GainersSourceConfig[];
  symbolEnrichment: {
    maxSymbols: number;
    allowPartial: boolean;
    retryOnce: boolean;
    pageTemplates: SymbolPageTemplate[];
  };
  session: {
    artifactRoot: string;
    writeCycleSubdirs: boolean;
  };
};

const DEFAULT_PATH = "config/browser-sources.defaults.json";

export async function loadBrowserSourcesConfig(path = DEFAULT_PATH): Promise<BrowserSourcesConfig> {
  const abs = resolve(process.cwd(), path);
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(abs, "utf8")) as unknown;
  } catch {
    throw new Error(`Cannot read browser sources config: ${path}`);
  }
  return assertBrowserSourcesConfig(raw);
}

export function assertBrowserSourcesConfig(value: unknown): BrowserSourcesConfig {
  if (!value || typeof value !== "object") throw new Error("Browser sources config must be an object");
  const cfg = value as BrowserSourcesConfig;
  if (cfg.schemaVersion !== 1) throw new Error("browser-sources schemaVersion must be 1");
  if (!cfg.defaultGainersSourceId) throw new Error("defaultGainersSourceId required");
  if (!Array.isArray(cfg.gainersSources) || cfg.gainersSources.length === 0) {
    throw new Error("gainersSources must be a non-empty array");
  }
  for (const source of cfg.gainersSources) {
    if (!source.id || !source.url || !source.parserId) {
      throw new Error(`Invalid gainers source entry: ${JSON.stringify(source)}`);
    }
  }
  if (!cfg.symbolEnrichment || !cfg.session?.artifactRoot) {
    throw new Error("symbolEnrichment and session.artifactRoot required");
  }
  return cfg;
}

export function resolveDefaultGainersSource(config: BrowserSourcesConfig): GainersSourceConfig {
  const preferred = config.gainersSources.find(
    (s) => s.enabled && s.id === config.defaultGainersSourceId,
  );
  if (preferred) return preferred;
  const first = config.gainersSources.find((s) => s.enabled);
  if (!first) throw new Error("No enabled gainers source configured");
  return first;
}

export function resolveGainersSourceById(config: BrowserSourcesConfig, id: string): GainersSourceConfig {
  const source = config.gainersSources.find((s) => s.id === id);
  if (!source) throw new Error(`Unknown gainers source id: ${id}`);
  if (!source.enabled) throw new Error(`Gainers source disabled: ${id}`);
  return source;
}
