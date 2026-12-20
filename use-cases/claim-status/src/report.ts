// The results as one web page: claims that need a person first, then everything else.
import type { PortalRun } from './run.js';
import { NOT_CHECKED, type Result } from './verify.js';

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function renderHtml(runs: PortalRun[]): string {
  const all = runs.flatMap((r) => r.results.map((c) => ({ ...c, recording: r.recording })));
  const section = (title: string, rows: (Result & { recording?: string })[], last: string) => rows.length ? `<h2>${title} (${rows.length})</h2>
<div class="scroll"><table><thead><tr><th>Payer</th><th>Claim</th><th>Service date</th><th>Billed</th><th>Status</th><th>${last}</th><th>Recording</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${esc(r.payer)}</td><td>${esc(r.claim)}</td><td>${esc(r.serviceDate)}</td><td>$${r.billed.toFixed(2)}</td><td><b>${esc(r.status)}</b></td><td>${esc(r.how)}</td><td>${r.recording ? `<a href="${esc(r.recording.replace(/^out\//, ''))}">Watch</a>` : ''}</td></tr>`).join('\n')}
</tbody></table></div>` : '';
  const changed = runs.filter((r) => r.newLayout).map((r) => `<p class="changed"><b>${esc(r.payer)} changed its page.</b> Confirm which column is which, then update src/payers.ts: ${esc(r.newLayout)}</p>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Claim status</title>
<style>
body { max-width: 1000px; margin: 32px auto; padding: 0 16px; color: #1f2733; font: 15px/1.5 system-ui, sans-serif; }
h1 { margin: 0; font-size: 24px; } h2 { margin: 28px 0 8px; font-size: 17px; }
.scroll { overflow-x: auto; } td:not(:nth-child(6)) { white-space: nowrap; } td:nth-child(6) { min-width: 220px; } table { width: 100%; border-collapse: collapse; }
th, td { padding: 8px 10px; border-bottom: 1px solid #dfe5ee; text-align: left; vertical-align: top; } th { color: #566173; font-size: 13px; }
.changed { padding: 12px 14px; background: #fff1d6; border-radius: 8px; overflow-wrap: anywhere; }
</style></head><body>
<h1>Claim status</h1>
<p>${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}. Mock portals and made-up claims.</p>
${changed}
${section('Not checked', all.filter((r) => r.status === NOT_CHECKED), 'Why')}
${section('Checked', all.filter((r) => r.status !== NOT_CHECKED), 'Read by')}
</body></html>
`;
}
