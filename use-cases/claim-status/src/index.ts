// Checks every claim in claims.csv and writes the results to out/.
//   npm run claims -- https://your-site.vercel.app
import './env.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { renderHtml } from './report.js';
import { checkClaims, siteFromArgs } from './run.js';
import { NOT_CHECKED } from './verify.js';

const started = Date.now();
const runs = await checkClaims(siteFromArgs(), { record: true });
const results = runs.flatMap((r) => r.results);

console.table(results.map(({ payer, claim, status, how }) => ({ payer, claim, status, how })));
for (const r of runs) if (r.newLayout) console.log(`${r.payer} changed its page. Confirm this, then update src/payers.ts:\n  ${r.newLayout}`);

const quote = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
mkdirSync('out', { recursive: true });
writeFileSync('out/claims.csv', ['payer,claim,service_date,billed,status,how',
  ...results.map((r) => [r.payer, r.claim, r.serviceDate, r.billed.toFixed(2), r.status, r.how].map(quote).join(','))].join('\n') + '\n');
writeFileSync('out/report.html', renderHtml(runs));

const missed = results.filter((r) => r.status === NOT_CHECKED).length;
console.log(`${results.length - missed} of ${results.length} claims checked in ${Math.round((Date.now() - started) / 1000)} s. Open out/report.html for the recordings.`);
