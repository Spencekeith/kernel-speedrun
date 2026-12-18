// Live view and replays: a person takes over the browser when the script gets stuck, then the script
// finishes the job. The whole session is saved as a video.
//
//   npx tsx building-blocks/live-view/run.ts <site>
//
// <site> is where the mock payer portal is deployed, for example https://your-site.vercel.app.
// It can't be localhost: the browser runs in Kernel's cloud.
import { client, withBrowser } from '../../lib/kernel.js';

const MINUTES = 10; // how long to wait for a person

const site = process.argv.slice(2).find((a) => a.startsWith('https://'));
if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
const claimsUrl = new URL('/mock-portal/claims', site).href;

const kernel = client();

// replay: true records the session. withBrowser prints the live view link, then downloads the video at the end.
await withBrowser(kernel, { block: 'live-view', replay: true }, async (browser) => {
  // The portal sends anyone without a session to its login page. This script has no login, so it's stuck.
  const landed = await run<string>(`await page.goto(${JSON.stringify(claimsUrl)}, { waitUntil: 'domcontentloaded' }); return page.url();`);
  if (landed !== claimsUrl) {
    // A second link for someone who should see the browser but not touch it. It stops working after the wait.
    const watch = await kernel.browsers.liveView.create(browser.session_id, { scope: 'read', ttl_seconds: MINUTES * 60 });
    console.log(`watch only: ${watch.url}`);
    console.log(`\nStuck at a login page. Open the live view link and sign in. Waiting up to ${MINUTES} minutes.`);
    await waitForPerson();
    console.log('signed in by a person, carrying on');
  }

  const claims = await run<Record<string, string>[]>(`
    return page.$$eval('#claims tbody tr', (rows) => rows.map((row) => {
      const [claim, serviceDate, billed, status, note] = [...row.cells].map((cell) => cell.textContent);
      return { claim, serviceDate, billed, status, note };
    }));
  `);
  console.table(claims, ['claim', 'serviceDate', 'billed', 'status', 'note']);

  // Checks for the claims page in short turns, so no single request stays open for minutes.
  async function waitForPerson() {
    const deadline = Date.now() + MINUTES * 60_000;
    while (Date.now() < deadline) {
      const there = await run<boolean>(`return page.waitForURL(${JSON.stringify(claimsUrl)}, { timeout: 20000 }).then(() => true, () => false);`);
      if (there) return;
    }
    throw new Error('Nobody signed in, so the script gave up.');
  }

  async function run<T>(code: string): Promise<T> {
    const res = await kernel.browsers.playwright.execute(browser.session_id, { code, timeout_sec: 60 });
    if (!res.success) throw new Error(res.error ?? 'script failed');
    return res.result as T;
  }
});
