// Runs the whole check several times and counts mistakes against known-answers.csv.
// Also shows what the old script would have said about the redesigned portal if nothing checked its work.
//   npm run measure -- https://your-site.vercel.app [--rounds 5]
import './env.js';
import { PAYERS } from './payers.js';
import { checkClaims, readCsv, siteFromArgs } from './run.js';
import { NOT_CHECKED } from './verify.js';

const site = siteFromArgs();
const flag = process.argv.indexOf('--rounds');
const rounds = flag > -1 ? Number(process.argv[flag + 1]) : 5;
if (!Number.isInteger(rounds) || rounds < 1) throw new Error('--rounds needs a whole number');
const answers = new Map(readCsv('known-answers.csv').map(([claim, status]) => [claim, status]));
const total = { right: 0, wrong: 0, missed: 0, rightlyLeft: 0 };
const old = { right: 0, wrong: 0 };

for (let round = 1; round <= rounds; round++) {
  const runs = await checkClaims(site, { record: false });
  const count = { right: 0, wrong: 0, missed: 0, rightlyLeft: 0 };
  for (const { claim, status, how } of runs.flatMap((r) => r.results)) {
    const answer = answers.get(claim);
    const kind = status === NOT_CHECKED ? (answer === NOT_CHECKED ? 'rightlyLeft' : 'missed') : status === answer ? 'right' : 'wrong';
    count[kind]++;
    total[kind]++;
    if (kind === 'wrong' || kind === 'missed') console.log(`  ${claim}: got "${status}" (${how}), should be "${answer}"`);
  }
  console.log(`round ${round}: ${describe(count)}`);

  // The old script took the status from its usual position and trusted it.
  if (round === 1) {
    for (const { payer, tables } of runs.filter((r) => r.newLayout)) {
      const position = PAYERS.find((p) => p.name === payer)!.headings.indexOf('Status');
      for (const row of tables[0].rows) old[row[position] === answers.get(row[0]) ? 'right' : 'wrong']++;
    }
  }
}

console.log(`\n${rounds} rounds: ${describe(total)}`);
if (old.right + old.wrong) console.log(`The old script with no checks, on the redesigned portal: ${old.wrong} of ${old.right + old.wrong} statuses wrong, and no error`);
process.exitCode = total.wrong ? 1 : 0;

function describe(c: typeof total) {
  return `${c.right} right, ${c.wrong} wrong, ${c.missed} missed, ${c.rightlyLeft} correctly left for a person`;
}
