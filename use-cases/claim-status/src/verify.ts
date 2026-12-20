// Turns a table from a portal into results, and refuses to report anything that doesn't check out.
// No browser and no model in here, so it can be tested on its own.
import { STATUSES, type Layout, type Payer } from './payers.js';

export interface Claim { payer: string; claim: string; serviceDate: string; billed: number }
export interface Table { headings: string[]; rows: string[][] }
export interface Result extends Claim {
  status: string; // one of STATUSES, or NOT_CHECKED
  how: string; // how it was read, or why it wasn't
}

export const NOT_CHECKED = 'not checked';
export const notChecked = (claims: Claim[], why: string): Result[] => claims.map((c) => ({ ...c, status: NOT_CHECKED, how: why }));

// The table the script was written for, if the page still has exactly one.
export function expectedTable(tables: Table[], payer: Payer): Table | undefined {
  const same = tables.filter((t) => t.headings.length === payer.headings.length && t.headings.every((h, i) => h === payer.headings[i]));
  return same.length === 1 ? same[0] : undefined;
}

// A layout is only usable if it names four different columns that each appear once.
export function layoutProblem(table: Table, layout: Layout): string | undefined {
  const names = [layout.claim, layout.serviceDate, layout.billed, layout.status];
  if (new Set(names).size !== names.length) return 'the same column was named twice';
  const bad = names.find((n) => table.headings.filter((h) => h === n).length !== 1);
  return bad === undefined ? undefined : `there isn't exactly one column called "${bad}"`;
}

// Finds each claim in the table and reports its status only if the rest of the row matches the clinic's own records.
export function readClaims(claims: Claim[], table: Table, layout: Layout, how: string): Result[] {
  const problem = layoutProblem(table, layout);
  if (problem) return notChecked(claims, problem);
  const at = (row: string[], heading: string) => row[table.headings.indexOf(heading)] ?? '';
  return claims.map((c) => {
    const skip = (why: string): Result => ({ ...c, status: NOT_CHECKED, how: why });
    const rows = table.rows.filter((r) => at(r, layout.claim) === c.claim);
    if (rows.length !== 1) return skip(rows.length ? 'listed more than once on the portal' : 'not on the portal');
    const [row] = rows;
    if (day(at(row, layout.serviceDate)) !== c.serviceDate) return skip(`service date doesn't match our records: "${at(row, layout.serviceDate)}"`);
    if (amount(at(row, layout.billed)) !== c.billed) return skip(`billed amount doesn't match our records: "${at(row, layout.billed)}"`);
    const status = at(row, layout.status);
    if (!STATUSES.includes(status)) return skip(`the portal says "${status}", which isn't a status we know`);
    return { ...c, status, how };
  });
}

// "2026-11-03" and "Nov 3, 2026" both become "2026-11-03". Anything else becomes "", which matches nothing.
export function day(text: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(text);
  const month = m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m[1]) + 1 : 0;
  return m && month ? `${m[3]}-${String(month).padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
}

export function amount(text: string): number {
  return /^\$?(\d{1,3}(,\d{3})+|\d+)\.\d{2}$/.test(text) ? Number(text.replace(/[$,]/g, '')) : NaN;
}
