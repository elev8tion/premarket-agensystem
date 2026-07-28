import type { ShortlistReport } from "./shortlist.js";

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type ShortlistHtmlMeta = {
  packetLabel?: string;
  nowLocalHHmm?: string;
  sessionLocalDate?: string;
};

export function renderShortlistHtml(report: ShortlistReport, meta: ShortlistHtmlMeta = {}): string {
  const rows = report.items.map((item) => {
    const momentum = item.momentum && item.momentum.status !== "REJECTED" ? item.momentum : null;
    const pillClass = item.action === "BUY_LIMIT_IF_IN_WINDOW" ? "go" : "watch";
    return `<tr>
  <td><strong>${esc(item.symbol)}</strong></td>
  <td><span class="pill ${pillClass}">${esc(item.action)}</span></td>
  <td>${esc(momentum?.gainPercent ?? "—")}</td>
  <td class="mono">${esc(momentum?.buyLimit ?? "—")}</td>
  <td class="mono">${esc(item.suggestedSellLimit ?? "—")}</td>
  <td class="mono">${esc(item.entryWindow.start)}–${esc(item.entryWindow.end)}</td>
  <td class="note">${esc(item.operatorNote)}</td>
</tr>`;
  }).join("\n");

  const rejected = report.rejected.map((item) => {
    const reason = item.qualification.status === "REJECTED"
      ? `${item.qualification.code}: ${item.qualification.reason}`
      : item.operatorNote;
    return `<tr class="rej"><td><strong>${esc(item.symbol)}</strong></td><td colspan="6">${esc(reason)}</td></tr>`;
  }).join("\n");

  const emptyRow = `<tr><td colspan="7">None</td></tr>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Premarket Shortlist${meta.sessionLocalDate ? ` ${esc(meta.sessionLocalDate)}` : ""}</title>
<style>
  :root { color-scheme: dark; --bg:#0A0A0A; --panel:#0C0C10; --text:#E9ECE0; --muted:#9A9A90; --lime:#9DD522; --red:#FF5C5C; --line:rgba(233,236,224,.08); }
  * { box-sizing: border-box; }
  body { margin:0; font: 14px/1.45 ui-sans-serif, system-ui, sans-serif; background:var(--bg); color:var(--text); }
  header { padding:28px 32px 12px; border-bottom:1px solid var(--line); }
  h1 { margin:0 0 8px; font-size:28px; letter-spacing:-.02em; }
  .meta { color:var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:12px; white-space:pre-wrap; }
  .mode { display:inline-block; margin-top:12px; padding:4px 10px; border:1px solid rgba(157,213,34,.35); color:var(--lime); border-radius:999px; font-size:12px; }
  main { padding:24px 32px 48px; }
  h2 { font-size:13px; text-transform:uppercase; letter-spacing:.08em; color:var(--muted); margin:28px 0 12px; }
  table { width:100%; border-collapse:collapse; background:var(--panel); border:1px solid var(--line); }
  th, td { text-align:left; padding:12px 14px; border-bottom:1px solid var(--line); vertical-align:top; }
  th { color:var(--muted); font-weight:500; font-size:12px; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .note { color:var(--muted); max-width:420px; }
  .pill { display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; font-family:ui-monospace,monospace; }
  .go { background:rgba(157,213,34,.12); color:var(--lime); }
  .watch { background:rgba(233,236,224,.06); color:var(--muted); }
  tr.rej td { color:var(--red); }
  footer { padding:0 32px 32px; color:var(--muted); font-size:12px; }
</style>
</head>
<body>
  <header>
    <h1>Premarket shortlist</h1>
    <div class="meta">${esc(report.configLine)}</div>
    <div class="mode">execution=${esc(report.executionMode)} · data=${esc(report.dataMode)}${meta.nowLocalHHmm ? ` · now=${esc(meta.nowLocalHHmm)}` : ""}${meta.sessionLocalDate ? ` · date=${esc(meta.sessionLocalDate)}` : ""}</div>
  </header>
  <main>
    <h2>Actionable (you place trades)</h2>
    <table>
      <thead><tr><th>Symbol</th><th>Action</th><th>Gain</th><th>Buy limit</th><th>Sell target</th><th>Window</th><th>Note</th></tr></thead>
      <tbody>
${rows || emptyRow}
      </tbody>
    </table>
    <h2>Rejected</h2>
    <table>
      <thead><tr><th>Symbol</th><th colspan="6">Reason</th></tr></thead>
      <tbody>
${rejected || emptyRow}
      </tbody>
    </table>
  </main>
  <footer>You place the trade · not live brokerage${meta.packetLabel ? ` · ${esc(meta.packetLabel)}` : ""}</footer>
</body>
</html>
`;
}
