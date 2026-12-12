// Level 1-1: a working browser session in five minutes.
//
//   npx tsx levels/1-1-first-session/run.ts                 Playwright, run next to the browser
//   npx tsx levels/1-1-first-session/run.ts --cdp           Playwright on this machine, driving the browser over CDP
//   npx tsx levels/1-1-first-session/run.ts --headless      no display, no live view
//   npx tsx levels/1-1-first-session/run.ts --replay        save an MP4 to replays/
//   npx tsx levels/1-1-first-session/run.ts https://...     a different page
import { chromium } from 'playwright-core';
import { client, withBrowser } from '../../lib/kernel.js';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const url = args.find((a) => a.startsWith('http')) ?? 'https://example.com';

const kernel = client();

await withBrowser(kernel, { level: '1-1', headless: flag('headless'), replay: flag('replay') }, async (browser) => {
  const started = Date.now();

  if (flag('cdp')) {
    // Path B. Playwright runs here. Every command crosses the internet to the browser
    // over the Chrome DevTools Protocol websocket.
    const remote = await chromium.connectOverCDP(browser.cdp_ws_url);
    const context = remote.contexts()[0] ?? (await remote.newContext());
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    console.log(`[cdp from this machine] ${await page.title()} (${page.url()}) in ${Date.now() - started} ms`);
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
  console.log(`[playwright next to the browser] ${title} (${landed}) in ${Date.now() - started} ms`);
});
