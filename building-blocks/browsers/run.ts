// Browsers: start a cloud browser, open a page, read something back.
//
//   npx tsx building-blocks/browsers/run.ts [url]   the script runs next to the browser
//   add --cdp       Playwright on this machine, driving the browser over CDP
//   add --headless  no display, no live view
//   add --replay    save an MP4 to replays/
import { chromium } from 'playwright-core';
import { client, withBrowser } from '../../lib/kernel.js';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const url = args.find((a) => a.startsWith('http')) ?? 'https://example.com';

const kernel = client();

const report = (how: string, title: string, landed: string, ms: number) => console.log(`[${how}] ${title} (${landed}) in ${ms} ms`);

await withBrowser(kernel, { block: 'browsers', headless: flag('headless'), replay: flag('replay') }, async (browser) => {
  const started = Date.now();

  if (flag('cdp')) {
    // Path B. Playwright runs here. Every command crosses the internet to the browser
    // over the Chrome DevTools Protocol websocket.
    const remote = await chromium.connectOverCDP(browser.cdp_ws_url);
    const context = remote.contexts()[0] ?? (await remote.newContext());
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    report('cdp from this machine', await page.title(), page.url(), Date.now() - started);
    await remote.close(); // disconnects; the browser itself is deleted by withBrowser
    return;
  }

  // Path A. The script is sent to Kernel and runs in the same VM as the browser.
  // One request out, one result back.
  const res = await kernel.browsers.playwright.execute(browser.session_id, {
    code: `
      await page.goto(${JSON.stringify(url)}, { waitUntil: 'domcontentloaded' });
      return { title: await page.title(), url: page.url() };
    `,
    timeout_sec: 60,
  });
  if (!res.success) throw new Error(res.error ?? 'script failed');
  const { title, url: landed } = res.result as { title: string; url: string };
  report('playwright next to the browser', title, landed, Date.now() - started);
});
