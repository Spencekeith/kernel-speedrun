// Checks the rules in verify.ts with tables made to break them. Needs no keys.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PAYERS } from './payers.js';
import { amount, day, expectedTable, NOT_CHECKED, readClaims, type Claim, type Table } from './verify.js';

const payer = PAYERS[0];
const claim: Claim = { payer: payer.name, claim: 'MCK-1', serviceDate: '2026-11-03', billed: 1180.5 };
const table = (...rows: string[][]): Table => ({ headings: payer.headings, rows });
const good = ['MCK-1', '2026-11-03', '$1180.50', 'Paid', ''];
const read = (t: Table, layout = payer.layout) => readClaims([claim], t, layout, 'script')[0];

test('reports a status when everything matches', () => assert.equal(read(table(good)).status, 'Paid'));

const refused: [string, Table][] = [
  ['the claim is missing', table()],
  ['the claim is listed twice', table(good, good)],
  ['the date is different', table(['MCK-1', '2026-11-04', '$1180.50', 'Paid', ''])],
  ['the amount is different', table(['MCK-1', '2026-11-03', '$118.50', 'Paid', ''])],
  ['the status is a word we don\'t know', table(['MCK-1', '2026-11-03', '$1180.50', 'Closed', ''])],
  ['the status is blank', table(['MCK-1', '2026-11-03', '$1180.50', '', ''])],
  ['the row is cut short', table(['MCK-1', '2026-11-03'])],
];
for (const [name, t] of refused) test(`refuses when ${name}`, () => assert.equal(read(t).status, NOT_CHECKED));

test('refuses a layout naming a column that isn\'t there', () => assert.equal(read(table(good), { ...payer.layout, status: 'Decision' }).status, NOT_CHECKED));
test('refuses a layout using one column twice', () => assert.equal(read(table(good), { ...payer.layout, status: 'Claim' }).status, NOT_CHECKED));
test('refuses a layout with the date and amount swapped', () => assert.equal(read(table(good), { ...payer.layout, serviceDate: 'Billed', billed: 'Service date' }).status, NOT_CHECKED));

test('notices a changed page', () => {
  assert.ok(expectedTable([table(good)], payer));
  assert.equal(expectedTable([{ headings: ['Claim', 'Service date', 'Billed', 'Previous status', 'Status'], rows: [] }], payer), undefined);
  assert.equal(expectedTable([table(good), table(good)], payer), undefined);
  assert.equal(expectedTable([], payer), undefined);
});

test('reads both date and amount styles, and nothing else', () => {
  assert.equal(day('Nov 3, 2026'), '2026-11-03');
  assert.equal(day('3/11/2026'), '');
  assert.equal(amount('$1,180.50'), 1180.5);
  assert.ok(Number.isNaN(amount('1.180,50')));
});
