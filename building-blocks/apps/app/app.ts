// This file runs on Kernel, not on your machine. ../run.ts deploys it and starts it.
import Kernel, { type KernelContext } from '@onkernel/sdk';
import { chromium } from 'playwright-core';

const kernel = new Kernel(); // Kernel supplies the key, limited to what the deployment allows
const app = kernel.app('claims-download');

// Signs in to the mock payer portal, clicks "Download CSV", totals the file where it landed, and returns both.
app.action('download-claims', async (ctx: KernelContext, payload?: { site: string }) => {
  if (!payload?.site) throw new Error('Pass the address of the deployed site');
  const { PORTAL_EMAIL, PORTAL_PASSWORD } = process.env; // set when the app was deployed
  if (!PORTAL_EMAIL || !PORTAL_PASSWORD) throw new Error('PORTAL_EMAIL and PORTAL_PASSWORD are not set');

  // Tied to this run, so stopping the run also ends the browser.
  const browser = await kernel.browsers.create({ invocation_id: ctx.invocation_id, timeout_seconds: 120 });
  try {
    const cdp = await chromium.connectOverCDP(browser.cdp_ws_url);
    const context = cdp.contexts()[0];
    const page = context.pages()[0];
    await page.goto(new URL('/mock-portal', payload.site).href);
    await page.fill('input[type=email]', PORTAL_EMAIL);
    await page.fill('input[type=password]', PORTAL_PASSWORD);
    await page.click('button[type=submit]');

    // Ask Chrome to say where it saves the file.
    const session = await context.newCDPSession(page);
    await session.send('Browser.setDownloadBehavior', { behavior: 'default', eventsEnabled: true });
    const saved = new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The download did not finish within 20 seconds')), 20_000);
      session.on('Browser.downloadProgress', (event) => {
        if (event.state === 'inProgress') return;
        clearTimeout(timer);
        if (event.state === 'completed' && event.filePath) resolve(event.filePath);
        else reject(new Error(`The download was ${event.state}`));
      });
    });
    const [path] = await Promise.all([saved, page.getByRole('link', { name: 'Download CSV' }).click()]);

    // The file is on the browser's machine, not the app's. Ordinary commands run there, so total it on the spot.
    const total = await kernel.browsers.process.exec(browser.session_id, {
      command: 'awk',
      args: ['-F,', 'NR > 1 { sum[$4] += $3 } END { for (status in sum) printf "%s: $%.2f\\n", status, sum[status] }', path],
      timeout_sec: 10,
    });
    if (total.exit_code !== 0) throw new Error(`awk failed: ${Buffer.from(total.stderr_b64 ?? '', 'base64')}`);
    const totals = Buffer.from(total.stdout_b64 ?? '', 'base64').toString();

    // Read the file before the browser is deleted.
    const file = await kernel.browsers.fs.readFile(browser.session_id, { path });
    return { path, totals, csv: await file.text() };
  } finally {
    await kernel.browsers.deleteByID(browser.session_id);
  }
});
