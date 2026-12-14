// Toolbox: Browsers and Playwright execution. A working browser session in five minutes.
//
//   npx tsx toolbox/browsers/run.ts "<challenge url>"   clear the level: prints your code
//   npx tsx toolbox/browsers/run.ts                     example.com, just to see it work
//   add --cdp       Playwright on this machine, driving the browser over CDP
//   add --headless  no display, no live view
//   add --replay    save an MP4 to replays/
import { chromium } from 'playwright-core';
import { client, withBrowser } from '../../lib/kernel.js';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const url = args.find((a) => a.startsWith('http')) ?? 'https://example.com';
const challenge = new URL(url).pathname.startsWith('/c/'); // a gauntlet challenge page shows a code in #code

const kernel = client();

const report = (how: string, title: string, landed: string, ms: number, code: string | null) => {
  console.log(`[${how}] ${title} (${landed}) in ${ms} ms`);
  if (challenge) console.log(code ? `\ncode: ${code}\npaste it into the map to clear the level` : '\nno code showed up. Check the player name in the address.');
};

await withBrowser(kernel, { level: 'browsers', headless: flag('headless'), replay: flag('replay') }, async (browser) => {
  const started = Date.now();

  if (flag('cdp')) {
    // Path B. Playwright runs here. Every command crosses the internet to the browser
    // over the Chrome DevTools Protocol websocket.
    const remote = await chromium.connectOverCDP(browser.cdp_ws_url);
    const context = remote.contexts()[0] ?? (await remote.newContext());
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const code = challenge ? await page.locator('#code', { hasText: 'KG-' }).textContent({ timeout: 10000 }).catch(() => null) : null;
    report('cdp from this machine', await page.title(), page.url(), Date.now() - started, code?.trim() ?? null);
    await remote.close(); // disconnects; the browser itself is deleted by withBrowser
    return;
  }

  // Path A. The script is sent to Kernel and runs in the same VM as the browser.
  // One request out, one result back.
  const res = await kernel.browsers.playwright.execute(browser.session_id, {
    code: `
      await page.goto(${JSON.stringify(url)}, { waitUntil: 'domcontentloaded' });
      let code = null;
      if (${challenge}) code = await page.locator('#code', { hasText: 'KG-' }).textContent({ timeout: 10000 }).catch(() => null);
      return { title: await page.title(), url: page.url(), code: code && code.trim() };
    `,
    timeout_sec: 60,
  });
  if (!res.success) throw new Error(res.error ?? 'script failed');
  const { title, url: landed, code } = res.result as { title: string; url: string; code: string | null };
  report('playwright next to the browser', title, landed, Date.now() - started, code);
});
