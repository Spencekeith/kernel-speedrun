// One morning's run: every portal at once, each in its own browser.
import { readFileSync } from 'node:fs';
import Kernel from '@onkernel/sdk';
import Anthropic from '@anthropic-ai/sdk';
import { PAYERS, type Payer } from './payers.js';
import { loginFromVault, readPortal } from './portal.js';
import { findLayout } from './relayout.js';
import { expectedTable, notChecked, readClaims, type Claim, type Result, type Table } from './verify.js';

const AT_ONCE = 3; // the free plan allows 5 browsers

export interface PortalRun {
  payer: string;
  results: Result[];
  tables: Table[]; // what was on the page
  newLayout?: string; // set when the page had changed: what Claude matched, for a person to confirm
  recording?: string;
}

export async function checkClaims(site: string, opts: { record: boolean }): Promise<PortalRun[]> {
  const kernel = new Kernel();
  const claude = process.env.ANTHROPIC_API_KEY ? new Anthropic() : undefined;
  const claims = readWorklist('claims.csv');
  const unknown = claims.find((c) => !PAYERS.some((p) => p.name === c.payer));
  if (unknown) throw new Error(`claims.csv has a payer with no entry in src/payers.ts: ${unknown.payer}`);
  const vaultId = await loginFromVault(kernel);

  const todo = PAYERS.filter((p) => claims.some((c) => c.payer === p.name));
  const runs: PortalRun[] = new Array(todo.length);
  let next = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (next < todo.length) {
      const i = next++;
      const mine = claims.filter((c) => c.payer === todo[i].name);
      // One portal failing must not take the others down, or go missing from the results.
      runs[i] = await checkPortal(kernel, claude, vaultId, site, todo[i], mine, opts.record).catch((e) => (
        { payer: todo[i].name, results: notChecked(mine, `something went wrong: ${(e as Error).message}`), tables: [] }
      ));
    }
  }));
  return runs;
}

async function checkPortal(kernel: Kernel, claude: Anthropic | undefined, vaultId: string, site: string, payer: Payer, claims: Claim[], record: boolean): Promise<PortalRun> {
  const file = record ? `out/recordings/${payer.name.toLowerCase().replace(/\s+/g, '-')}.mp4` : undefined;
  const { page, recording } = await readPortal(kernel, vaultId, site, payer, file);
  const run = { payer: payer.name, tables: 'tables' in page ? page.tables : [], recording };
  if ('stuck' in page) return { ...run, results: notChecked(claims, page.stuck) };

  // The usual case: the page is exactly what the script was written for, so no model is involved.
  const table = expectedTable(page.tables, payer);
  if (table) return { ...run, results: readClaims(claims, table, payer.layout, 'script') };

  if (!claude) return { ...run, results: notChecked(claims, 'the claims page has changed') };
  const found = await findLayout(claude, page.tables);
  if (!found) return { ...run, results: notChecked(claims, 'the claims page has changed, and Claude couldn\'t tell which column is which') };
  return { ...run, results: readClaims(claims, found.table, found.layout, 'new layout, matched by Claude'), newLayout: `${Object.entries(found.layout).map(([k, v]) => `${k} is "${v}"`).join(', ')}. ${found.why}` };
}

export function readCsv(file: string): string[][] {
  return readFileSync(file, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map((line) => line.split(',').map((v) => v.trim()));
}

function readWorklist(file: string): Claim[] {
  return readCsv(file).map(([payer, claim, serviceDate, billed]) => ({ payer, claim, serviceDate, billed: Number(billed) }));
}

// The address of the deployed mock portals, from the command line. Kernel's browsers can't reach localhost.
export function siteFromArgs(): string {
  if (!process.env.KERNEL_API_KEY) throw new Error('KERNEL_API_KEY is not set. Copy .env.example to .env and add your key.');
  const site = process.argv.slice(2).find((a) => a.startsWith('https://'));
  if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
  return site;
}
