import { readFile } from "node:fs/promises";
import type { BrowserResearchPacket } from "./types.js";

export function assertBrowserResearchPacket(value: unknown): BrowserResearchPacket {
  if (!value || typeof value !== "object") throw new Error("Research packet must be an object");
  const packet = value as BrowserResearchPacket;
  if (packet.schemaVersion !== 1) throw new Error("Unsupported research packet schemaVersion");
  if (!Array.isArray(packet.gainers) || !Array.isArray(packet.candidates)) {
    throw new Error("Research packet requires gainers[] and candidates[]");
  }
  if (!packet.sessionLocalDate || !packet.timezone || !packet.capturedAt) {
    throw new Error("Research packet requires capturedAt, sessionLocalDate, timezone");
  }
  for (const row of packet.gainers) {
    if (!row.symbol || row.rank < 1) throw new Error("Invalid gainer row");
  }
  for (const row of packet.candidates) {
    if (!row.symbol) throw new Error("Invalid candidate row");
    if (!Array.isArray(row.catalysts)) throw new Error(`Candidate ${row.symbol} missing catalysts[]`);
    if (!Array.isArray(row.sources) || row.sources.length === 0) {
      throw new Error(`Candidate ${row.symbol} requires sources[]`);
    }
  }
  return packet;
}

export async function loadBrowserResearchPacket(path: string): Promise<BrowserResearchPacket> {
  const raw = JSON.parse(await readFile(path, "utf8")) as unknown;
  return assertBrowserResearchPacket(raw);
}

export function rankGainers(packet: BrowserResearchPacket, topN: number): BrowserResearchPacket["gainers"] {
  return [...packet.gainers]
    .sort((a, b) => a.rank - b.rank || b.symbol.localeCompare(a.symbol))
    .slice(0, topN);
}
