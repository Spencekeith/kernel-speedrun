// Browser pools: keep browsers running ahead of time, share them between jobs, and see what one job leaves for the next.
//
//   npx tsx building-blocks/browser-pools/run.ts
//
// Takes two to three minutes, mostly waiting for the pool to fill.
import { client } from '../../lib/kernel.js';

const POOL = 'kernel-speedrun-pool';
const SIZE = 2;
// An acquired browser that sits idle this long is taken back and replaced. Keep it longer than any wait in your job.
const IDLE_LIMIT = 300;
const SETTINGS = { headless: false, kiosk_mode: true, viewport: { width: 1280, height: 800 } };

const kernel = client();
const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(2)} s`;

// A pool holds its browsers until it is deleted, so clear one left by a run that was cut off.
await deletePool();
try {
  await kernel.browserPools.create({ name: POOL, size: SIZE, timeout_seconds: IDLE_LIMIT, ...SETTINGS });
  await waitUntilFull();
  await compareSpeed();
  await shareBetweenJobs();
  await showWhatCarriesOver();
} finally {
  await deletePool();
  console.log('\npool deleted');
}

async function waitUntilFull() {
  const started = performance.now();
  let ready = -1;
  while (ready < SIZE) {
    if (performance.now() - started > 5 * 60_000) throw new Error('The pool did not fill within 5 minutes');
    const pool = await kernel.browserPools.retrieve(POOL);
    if (pool.available_count !== ready) {
      ready = pool.available_count;
      console.log(`${ready} of ${SIZE} browsers ready after ${seconds(started)}`);
    }
    if (ready < SIZE) await new Promise((r) => setTimeout(r, 2000));
  }
}

// The same browser settings, made from scratch and taken from the pool.
async function compareSpeed() {
  let started = performance.now();
  const fresh = await kernel.browsers.create({ timeout_seconds: IDLE_LIMIT, ...SETTINGS });
  console.log(`\ncreate a browser:      ${seconds(started)}`);
  await kernel.browsers.deleteByID(fresh.session_id);

  started = performance.now();
  const id = await acquire();
  console.log(`acquire from the pool: ${seconds(started)}`);
  await release(id, true);
}

// Four jobs, two browsers. A job that finds none free waits for one to be released.
async function shareBetweenJobs() {
  console.log('\nfour jobs, two browsers');
  const pages = ['https://example.com', 'https://example.org', 'https://example.net', 'https://www.iana.org'];
  await Promise.all(pages.map(async (url, i) => {
    const started = performance.now();
    const id = await acquire();
    const waited = seconds(started);
    try {
      const title = await inBrowser(id, `await page.goto(${JSON.stringify(url)}); return page.title()`);
      console.log(`  job ${i + 1} waited ${waited} for browser ${id.slice(0, 6)}: ${title}`);
    } finally {
      await release(id, true);
    }
  }));
}

// One user leaves a cookie behind. Does the next user get it?
async function showWhatCarriesOver() {
  console.log('\nwhat the next user finds');
  for (const reuse of [true, false]) {
    const first = await acquire();
    // Hold the other browser, so the next user can only get the one being released.
    const other = await acquire();
    await inBrowser(first, `await context.addCookies([{ name: 'user', value: 'first', url: 'https://example.com' }])`);
    await release(first, reuse);

    const started = performance.now();
    const next = await acquire();
    const waited = seconds(started);
    const cookies = await inBrowser(next, `return (await context.cookies('https://example.com')).map((c) => c.name + '=' + c.value)`) as string[];
    console.log(`  reuse: ${reuse} -> ${cookies.join(', ') || 'no cookies'} (waited ${waited})`);
    await release(next, false);
    await release(other, true);
  }
}

async function acquire(): Promise<string> {
  const browser = await kernel.browserPools.acquire(POOL, { acquire_timeout_seconds: 90 });
  if (!browser) throw new Error('No browser became free within 90 seconds');
  return browser.session_id;
}

async function release(session_id: string, reuse: boolean) {
  await kernel.browserPools.release(POOL, { session_id, reuse });
}

async function inBrowser(id: string, code: string): Promise<unknown> {
  const run = await kernel.browsers.playwright.execute(id, { code, timeout_sec: 30 });
  if (!run.success) throw new Error(run.error);
  return run.result;
}

async function deletePool() {
  try {
    await kernel.browserPools.delete(POOL, { force: true }); // force: also end browsers still in use
  } catch (e) {
    if ((e as { status?: number }).status !== 404) throw e;
  }
}
