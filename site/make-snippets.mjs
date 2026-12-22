// Copies the code and output shown on the map out of the building blocks and use cases, into snippets.js.
//   node site/make-snippets.mjs           after changing a block's run.ts or a README
//   node site/make-snippets.mjs --check   fails if snippets.js is out of date
import { readFile, writeFile } from 'node:fs/promises';

// One entry per tab: [tab name, code, output, how to run it].
// The tab name says what this way of running it shows. The last part is only for blocks with flags.
// code: [first line starts with, last line starts with] for each piece, from the block's run.ts,
// or from lib/kernel.ts if 'lib' comes after them.
// output: [some text from the sample output, first line, last line] from the block's README. The lines are optional.
//   Or { run, first, last }: a run saved in runs/ by capture.mjs, which the map replays with its timing. The lines are optional.
const PICKS = {
  browsers: [
    ['next to the browser', [['const res = await kernel.browsers.playwright.execute', '});']], { run: 'browsers' }, 'run.ts'],
    ['over CDP', [['const remote = await chromium.connectOverCDP', "await page.goto(url"]], { run: 'browsers--cdp' }, 'run.ts --cdp'],
    ['headless', [['const browser = await kernel.browsers.create', '});', 'lib']], { run: 'browsers--headless' }, 'run.ts --headless'],
    ['record a replay', [['const browser = await kernel.browsers.create', '});', 'lib'], ['await kernel.browsers.replays.stop', 'const video', 'lib']], { run: 'browsers--replay' }, 'run.ts --replay'],
  ],
  'site-access': [
    ['proxy and signed requests', [['// `auto` means', "withBrowser(kernel, { block: 'site-access', create: { challenge"], ["withBrowser(kernel, { block: 'site-access', create: { extensions", "withBrowser(kernel, { block: 'site-access', create: { extensions"]], { run: 'site-access' }, 'run.ts <site>'],
    ['solve a CAPTCHA', [['create: {', '},'], ['// Nothing here touches', '}'], ['const reply = await', '`) as string;']], { run: 'site-access--challenge' }, 'run.ts --challenge'],
  ],
  'egress-allowlists': [
    ['run.ts', [['create: allowedHosts', 'create: allowedHosts'], ["results['page sends data", '`);'], ["results['script sends", "results['script sends"]], { run: 'egress-allowlists' }],
  ],
  logins: [
    ['first run', [['const result = await kernel.vaults.items.performOperation', '}, { maxRetries: 0 });']], { run: 'logins-first-run', first: 'browser ...', last: 'signed in' }],
    ['second run', [['// save_changes writes', 'create: {'], ['let landed = await open', 'let landed = await open']], { run: 'logins-second-run', first: 'browser ...', last: 'already signed in' }],
  ],
  'computer-controls': [
    ['run.ts', [['const runner = claude.beta', '});'], ['confirm: async', '},']], { run: 'computer-controls' }],
  ],
  'live-view': [
    ['run.ts', [['const browser = await kernel.browsers.create', '});', 'lib'], ['const watch = await', 'const watch = await'], ['async function waitForPerson', '}']]],
  ],
  telemetry: [
    ['a failed run', [['telemetry: { browser:', 'telemetry: { browser:'], ['for await (const { event }', 'for await (const { event }']], { run: 'telemetry' }, 'run.ts <site>'],
    ['results over 30 days', [['const { groups } = await', '});']], { run: 'telemetry--history' }, 'run.ts --history'],
  ],
  'browser-pools': [
    ['create or acquire', [['await kernel.browserPools.create', 'await kernel.browserPools.create'], ['const fresh = await', 'const fresh = await'], ['const browser = await kernel.browserPools.acquire', 'const browser = await kernel.browserPools.acquire']], { run: 'browser-pools', first: '0 of 2 browsers', last: 'acquire from the pool:' }],
    // The jobs finish in a different order each time. These are the first and last job lines of the saved run.
    ['four jobs, two browsers', [['await Promise.all(pages', '}));']], { run: 'browser-pools', first: 'job 3 waited', last: 'job 4 waited' }],
    ['reuse: true or false', [['await inBrowser(first', 'await release(first, reuse)'], ['const next = await acquire', 'const cookies = await']], { run: 'browser-pools', first: 'reuse: true', last: 'reuse: false' }],
  ],
  apps: [
    ['run.ts', [['const appPolicy', '};'], ['const { id } = await kernel.invocations', '});']], { run: 'apps' }],
  ],
  webmcp: [
    ['run.ts', [['const { tools } = await', 'return tools.filter'], ['const result = await kernel.browsers.webmcp', 'const result = await kernel.browsers.webmcp']], { run: 'webmcp' }],
  ],
  'mcp-server': [
    ['run.ts', [['const ALLOWED', 'const ALLOWED'], ['const { tools } = await', 'const allowed = tools'], ['const runner = new', '});']], { run: 'mcp-server' }],
  ],
  'api-keys': [
    ['run.ts', [['policy: {', '},'], ['const lookup = await', 'const lookup = await'], ['await kernel.apiKeys.delete(key.id);', 'console.log(`use it again']], ['look up an API key']],
  ],
  payments: [
    ['the whole purchase', [['const FIELDS', '] as const;'], ['const result = await kernel.vaults.items.performOperation', '}, { maxRetries: 0 });']], ['fill: completed'], 'run.ts <site>'],
    ['check the total and stop', [['const { products } = await callTool', 'const { products } = await callTool'], ['// Check the total on the page', "if (args.includes('--stop"]], { run: 'payments--stop-before-paying' }, 'run.ts <site> --stop-before-paying'],
  ],
};

// What a use case printed: some text from the sample output in its README.
const RESULTS = { 'claim-status': 'claims checked in', 'signup-qualification': 'Wrote out/report.html' };

// The lines from the one starting with `first` to the next one at the same indent starting with `last`.
function range(lines, first, last, where) {
  const from = lines.findIndex((l) => l.trim().startsWith(first));
  const indent = lines[from]?.search(/\S/);
  const to = lines.findIndex((l, i) => i >= from && l.search(/\S/) === indent && l.trim().startsWith(last));
  if (from < 0 || to < 0) throw new Error(`${where}: can't find "${first}" to "${last}"`);
  return [from, to, indent];
}
function cut(lines, first, last, where) {
  const [from, to, indent] = range(lines, first, last, where);
  return lines.slice(from, to + 1).map((l) => l.slice(indent)).join('\n');
}

// A saved run, or the part of it between two lines: what it printed, and when each line appeared.
// `from` is when the line before the first one appeared, so the wait for the first one is known.
async function saved({ run, first, last }, where) {
  const { command, date, lines } = JSON.parse(await readFile(new URL(`runs/${run}.json`, import.meta.url), 'utf8'));
  const [from, to, indent] = first ? range(lines.map(([, text]) => text), first, last, where) : [0, lines.length - 1, 0];
  const part = lines.slice(from, to + 1);
  return { output: part.map(([, text]) => text.slice(indent)).join('\n'), replay: { command, date, from: from ? lines[from - 1][0] : 0, ...(from ? { skipped: true } : {}), at: part.map(([at]) => at) } };
}

// The sample output in a README: its code fences with no language.
const samples = (readme) => [...readme.matchAll(/^```(\w*)\n([\s\S]*?)\n```$/gm)].filter((m) => !m[1]).map((m) => m[2]);

const lib = (await readFile(new URL('../lib/kernel.ts', import.meta.url), 'utf8')).split('\n');
const blocks = new URL('../building-blocks/', import.meta.url);
const snippets = {};
for (const [id, tabs] of Object.entries(PICKS)) {
  const source = (await readFile(new URL(`${id}/run.ts`, blocks), 'utf8')).split('\n');
  const readme = await readFile(new URL(`${id}/README.md`, blocks), 'utf8');
  const fences = samples(readme);
  snippets[id] = await Promise.all(tabs.map(async ([name, pieces, sample, run]) => {
    const code = pieces.map(([first, last, from]) => cut(from === 'lib' ? lib : source, first, last, id)).join('\n\n');
    if (!sample) return { name, code };
    if (!Array.isArray(sample)) return { name, code, ...(run ? { run } : {}), ...(await saved(sample, id)) };
    const [text, first, last] = sample;
    const fence = fences.find((f) => f.includes(text));
    if (!fence) throw new Error(`${id}: no sample output in the README contains "${text}"`);
    const output = first ? cut(fence.split('\n'), first, last, id) : fence.replace(/^\$ run\.ts.*\n/, '');
    return run ? { name, code, output, run } : { name, code, output };
  }));
}

const results = {};
for (const [id, text] of Object.entries(RESULTS)) {
  const readme = await readFile(new URL(`../use-cases/${id}/README.md`, import.meta.url), 'utf8');
  results[id] = samples(readme).find((f) => f.includes(text));
  if (!results[id]) throw new Error(`${id}: no sample output in the README contains "${text}"`);
}

const file = new URL('snippets.js', import.meta.url);
const text = `// Made by make-snippets.mjs from the building blocks and use cases. Don't edit it here.\nconst SNIPPETS = ${JSON.stringify(snippets, null, 2)};\nconst RESULTS = ${JSON.stringify(results, null, 2)};\n`;
if (process.argv.includes('--check')) {
  if ((await readFile(file, 'utf8')) !== text) throw new Error('snippets.js is out of date. Run: node site/make-snippets.mjs');
} else await writeFile(file, text);
