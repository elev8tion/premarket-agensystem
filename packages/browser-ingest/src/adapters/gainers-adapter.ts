import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { captureGainersPacket } from "../playwright-capture.js";
import {
  loadBrowserSourcesConfig,
  resolveDefaultGainersSource,
  resolveGainersSourceById,
  type BrowserSourcesConfig,
  type GainersSourceConfig,
} from "../sources.js";
import type { BrowserResearchPacket } from "../types.js";

export type GainersCaptureRequest = {
  sessionLocalDate: string;
  timezone: string;
  topN: number;
  headless?: boolean;
  urlOverride?: string;
  tableSelectorOverride?: string;
  sourceId?: string;
  fixtureMode?: boolean;
  sourcesConfig?: BrowserSourcesConfig;
};

export class GainersCaptureError extends Error {
  retryable: boolean;
  constructor(message: string, retryable = true) {
    super(message);
    this.name = "GainersCaptureError";
    this.retryable = retryable;
  }
}

export async function captureDefaultGainers(req: GainersCaptureRequest): Promise<BrowserResearchPacket> {
  const sources = req.sourcesConfig ?? await loadBrowserSourcesConfig();
  const source: GainersSourceConfig = req.sourceId
    ? resolveGainersSourceById(sources, req.sourceId)
    : resolveDefaultGainersSource(sources);

  const url = resolveCaptureUrl(source, req);
  const tableSelector = req.tableSelectorOverride ?? source.tableSelector;

  try {
    return await captureGainersPacket({
      sessionLocalDate: req.sessionLocalDate,
      timezone: req.timezone,
      topN: req.topN,
      gainersUrl: url,
      ...(tableSelector !== undefined ? { tableSelector } : {}),
      headless: req.headless ?? true,
      timeoutMs: source.timeoutMs ?? 45_000,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new GainersCaptureError(`Gainers capture failed (${source.id}): ${message}`, true);
  }
}

function resolveCaptureUrl(source: GainersSourceConfig, req: GainersCaptureRequest): string {
  if (req.urlOverride) return req.urlOverride;
  if (req.fixtureMode) {
    const fixture = source.fixtureHtmlPath ?? "fixtures/browser-research/sample-gainers-table.html";
    return pathToFileURL(resolve(process.cwd(), fixture)).href;
  }
  if (source.url.startsWith("file://fixtures/")) {
    const rel = source.url.replace("file://", "");
    return pathToFileURL(resolve(process.cwd(), rel)).href;
  }
  return source.url;
}
