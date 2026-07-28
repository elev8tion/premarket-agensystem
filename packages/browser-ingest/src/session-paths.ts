import { join } from "node:path";

export type SessionArtifactPaths = {
  sessionDir: string;
  packet: string;
  shortlistJson: string;
  shortlistHtml: string;
  runLog: string;
  enrichmentGaps: string;
  cycleDir?: string;
};

export function buildSessionPaths(
  sessionLocalDate: string,
  localHHmm: string,
  root = "fixtures/browser-research/sessions",
  writeCycleSubdirs = true,
): SessionArtifactPaths {
  const sessionDir = join(root, sessionLocalDate);
  const cycleKey = localHHmm.replace(":", "");
  const cycleDir = writeCycleSubdirs ? join(sessionDir, "cycles", cycleKey) : undefined;
  return {
    sessionDir,
    packet: join(sessionDir, "packet.json"),
    shortlistJson: join(sessionDir, "shortlist.json"),
    shortlistHtml: join(sessionDir, "shortlist.html"),
    runLog: join(sessionDir, "run.log"),
    enrichmentGaps: join(sessionDir, "enrichment-gaps.json"),
    ...(cycleDir !== undefined ? { cycleDir } : {}),
  };
}
