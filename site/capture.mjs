// Runs a building block and saves what it printed, with the time each line appeared, to site/runs/.
// The map replays these in a block's Result box. Run make-snippets.mjs afterwards.
//   node site/capture.mjs browsers --cdp
//   node site/capture.mjs egress-allowlists https://your-site.vercel.app
//   node site/capture.mjs logins https://your-site.vercel.app --save-as logins-second-run
// Run it from the root of the repo. Nothing is saved if the run fails or prints a secret.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { ACCOUNT } from './api/_claims.js';

const [block, ...args] = process.argv.slice(2);
if (!block) throw new Error('Usage: node site/capture.mjs <block> [arguments for its run.ts] [--save-as <name>]');
const named = args.indexOf('--save-as');
const [, saveAs] = named < 0 ? [] : args.splice(named, 2);

// The same edits the READMEs make to sample output: no live view links, no ids, no whole IP addresses.
const keep = (line) => !line.startsWith('live view: ');
const tidy = (line) => line
  .replace(/\x1b\[[0-9;]*m/g, '')
  .replace(/^browser \S+ ready/, 'browser ... ready')
  .replace(/(report saved to task) \S+/, '$1 ...')
  .replace(/\b(\d{1,3}\.\d{1,3})\.\d{1,3}\.\d{1,3}\b/g, '$1.x.x');

// Every value in the env files, and the mock portal's password. None of them may show up in a saved run.
const secrets = [['the mock portal password', ACCOUNT.password]];
for (const file of ['.env', 'site/.env.local']) {
  const text = await readFile(file, 'utf8').catch(() => '');
  for (const [, name, value] of text.matchAll(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]+)"?\s*$/gm)) if (value.length >= 8) secrets.push([name, value]);
}

const started = performance.now();
const lines = [];
let rest = '';
const child = spawn('npx', ['tsx', `building-blocks/${block}/run.ts`, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
const take = (chunk) => {
  const at = Math.round(performance.now() - started);
  const parts = (rest + chunk).split('\n');
  rest = parts.pop();
  for (const text of parts) if (keep(text)) lines.push([at, tidy(text)]);
};
child.stdout.setEncoding('utf8').on('data', take);
child.stderr.setEncoding('utf8').on('data', take);
const code = await new Promise((done) => child.on('close', done));
const ms = Math.round(performance.now() - started);
if (rest && keep(rest)) lines.push([ms, tidy(rest)]);

for (const [at, text] of lines) console.log(`${(at / 1000).toFixed(1).padStart(6)} s  ${text}`);
if (code !== 0) throw new Error(`The run failed (exit ${code}), so nothing was saved`);
for (const [name, value] of secrets) if (lines.some(([, text]) => text.includes(value))) throw new Error(`The output contains ${name}, so nothing was saved`);

const flags = args.filter((a) => a.startsWith('--')).join('');
const command = ['run.ts', ...args.map((a) => (/^https?:/.test(a) ? '<site>' : a))].join(' ');
const date = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
await mkdir('site/runs', { recursive: true });
const file = `site/runs/${saveAs ?? block + flags}.json`;
await writeFile(file, `{\n  "command": ${JSON.stringify(command)},\n  "date": "${date}",\n  "ms": ${ms},\n  "lines": [\n${lines.map((l) => `    ${JSON.stringify(l)}`).join(',\n')}\n  ]\n}\n`);
console.log(`saved ${file}: ${lines.length} lines in ${(ms / 1000).toFixed(1)} s`);
