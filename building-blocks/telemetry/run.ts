// Telemetry and reports: find out why a run failed, after its browser is gone, and keep score across runs.
//
//   npx tsx building-blocks/telemetry/run.ts <site>      two runs: one that works and one with an old password
//   npx tsx building-blocks/telemetry/run.ts --history   results of every run in the last 30 days
//
// <site> is where the mock payer portal is deployed, for example https://your-site.vercel.app.
// It can't be localhost: the browser runs in Kernel's cloud.
import { chromium } from 'playwright-core';
import { client, withBrowser } from '../../lib/kernel.js';
import { ACCOUNT } from '../../site/api/_claims.js';

const LABEL = { app: 'kernel-speedrun', block: 'telemetry' }; // put on every task, so --history can find them
const DAY = 24 * 60 * 60 * 1000;

const args = process.argv.slice(2);
const kernel = client();

if (args.includes('--history')) {
  await history();
  process.exit();
}

const site = args.find((a) => a.startsWith('https://'));
if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
const loginUrl = new URL('/mock-portal', site).href;

const runs = await Promise.all([
  checkClaims('current password', ACCOUNT.password),
  checkClaims('old password', 'changed-last-week'),
]);

for (const run of runs) {
  console.log(`\n${run.name}: ${run.result}`);
  console.log(`  what the script knew: ${run.message}`);
  console.log('  what telemetry shows:');
  for (const step of run.steps) console.log(`    ${step}`);
  console.log(`  report saved to task ${run.task}`);
}

async function checkClaims(name: string, password: string) {
  // A task is the goal. Reports about how it went are attached to it.
  const task = await kernel.tasks.create({
    description: `Read the claims on the mock payer portal (${name})`,
    target_website: new URL(loginUrl).host,
    metadata: LABEL,
  });
  const started = new Date();
  let sessionId = '';
  let result: 'succeeded' | 'failed' = 'succeeded';
  let message = '';
  try {
    message = await withBrowser(kernel, {
      block: 'telemetry',
      create: {
        // Record page visits, and problems with the browser itself.
        // `network` is left off on purpose: it would record the sign-in form, password included.
        telemetry: { browser: { page: { enabled: true }, system: { enabled: true } } },
      },
    }, async (browser) => {
      sessionId = browser.session_id;
      await kernel.tasks.linkBrowsers(task.id, { session_ids: [sessionId] });
      const cdp = await chromium.connectOverCDP(browser.cdp_ws_url);
      const page = cdp.contexts()[0].pages()[0];
      await page.goto(loginUrl);
      await page.fill('input[type=email]', ACCOUNT.email);
      await page.fill('input[type=password]', password);
      await page.click('button[type=submit]');
      const rows = page.locator('#claims tbody tr');
      await rows.first().waitFor({ timeout: 8000 });
      return `read ${await rows.count()} claims`;
    });
  } catch (e) {
    result = 'failed';
    message = (e instanceof Error ? e.message : String(e)).split('\n')[0];
  }

  // The browser has been deleted by now. Its events are kept for 30 days.
  const steps = sessionId ? await pagesVisited(sessionId, started) : [];
  await kernel.reports.create({
    task_id: task.id,
    type: 'task.result',
    data: { result, evidence: `${message} Pages visited: ${steps.join(', ') || 'none'}`.slice(0, 2000) },
  });
  return { name, result, message, steps, task: task.id };
}

async function pagesVisited(sessionId: string, since: Date): Promise<string[]> {
  const steps: string[] = [];
  for await (const { event } of kernel.browsers.telemetry.events(sessionId, { since: since.toISOString(), limit: 100 })) {
    if (event.type === 'page_navigation') {
      // Pages embedded in other pages have a parent. Skip those.
      if (event.data?.parent_frame_id || !event.data?.url?.startsWith('http')) continue;
      const { pathname, search } = new URL(event.data.url);
      steps.push(pathname + search);
    }
    if (event.type === 'page_crashed' || event.type === 'system_oom_kill') steps.push(event.type);
  }
  return steps;
}

async function history() {
  const now = Date.now();
  const { groups } = await kernel.reports.query({
    type: 'task.result',
    task_filter: { metadata: LABEL },
    group_by: ['data.result'],
    aggregate: { operation: 'count_distinct', field: 'task_id' },
    occurred_after: new Date(now - 30 * DAY).toISOString(),
    occurred_before: new Date(now).toISOString(),
  });
  console.log('runs in the last 30 days, by result (new reports take about 75 minutes to show up)');
  if (!groups.length) console.log('  none yet');
  for (const { key, value } of groups) console.log(`  ${key['data.result']}: ${value}`);
}
