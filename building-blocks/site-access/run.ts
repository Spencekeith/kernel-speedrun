// Site access: what a site can tell about your browser, and two ways to deal with it. Blend in, or say who you are.
//
//   npx tsx building-blocks/site-access/run.ts <site>        where the browser connects from, and signed requests
//   npx tsx building-blocks/site-access/run.ts --challenge   Kernel solves a CAPTCHA on Google's public demo page
//
// <site> is where site/ is deployed, for example https://your-site.vercel.app.
// Signed requests need an extension in your Kernel account. The README has the one command that adds it.
import { resolveTxt } from 'node:dns/promises';
import { client, withBrowser } from '../../lib/kernel.js';

const EXTENSION = 'web-bot-auth';
const SIGNATURE_CHECK = 'https://http-message-signatures-example.research.cloudflare.com/'; // Cloudflare's test page
const CAPTCHA_DEMO = 'https://www.google.com/recaptcha/api2/demo'; // Google's test page
const CAPTCHA_WAIT = 120; // seconds to give Kernel's solver

const args = process.argv.slice(2);
const kernel = client();

if (args.includes('--challenge')) {
  await challenge();
} else {
  const site = args.find((a) => a.startsWith('https://'));
  if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
  const seenUrl = new URL('/api/seen', site).href;

  // Three browsers at once: an ordinary one, one behind Kernel's proxy, and one that signs its requests.
  const runs = [
    withBrowser(kernel, { block: 'site-access', create: { proxy: { mode: 'direct' } } },
      async (b) => ({ from: await network(b.session_id, seenUrl), signature: await signature(b.session_id) })),
    // `auto` means Kernel's managed proxy, but only while challenge handling is on. Otherwise it means no proxy.
    withBrowser(kernel, { block: 'site-access', create: { challenge_handling: { enabled: true }, proxy: { mode: 'auto' } } },
      (b) => network(b.session_id, seenUrl)),
    withBrowser(kernel, { block: 'site-access', create: { extensions: [{ name: EXTENSION }] } },
      (b) => signature(b.session_id)),
  ] as const;
  await Promise.allSettled(runs); // if one fails, let the others finish and delete their browsers first
  const [plain, proxied, signed] = await Promise.all(runs);

  console.log('\nwhere the site sees the browser connecting from');
  console.log(`  no proxy:         ${plain.from}`);
  console.log(`  Kernel's proxy:   ${proxied}`);
  console.log('\nwhat Cloudflare\'s test page says about the request');
  console.log(`  ordinary browser: ${plain.signature}`);
  console.log(`  signed requests:  ${signed}`);
}

// Asks our own site which address it saw, then looks up who owns that address.
async function network(browser: string, seenUrl: string): Promise<string> {
  const { ip } = JSON.parse(await run(browser, `
    await page.goto(${JSON.stringify(seenUrl)});
    return page.innerText('body');
  `) as string) as { ip: string };
  // Team Cymru publishes who owns each block of addresses, as DNS records.
  const [[origin]] = await resolveTxt(`${ip.split('.').reverse().join('.')}.origin.asn.cymru.com`);
  const [[owner]] = await resolveTxt(`AS${origin.split(' ')[0]}.asn.cymru.com`);
  return `${ip}, owned by ${owner.split('|').at(-1)?.trim()}`;
}

async function signature(browser: string): Promise<string> {
  return await run(browser, `
    await page.goto(${JSON.stringify(SIGNATURE_CHECK)});
    return (await page.innerText('header h3')).trim();
  `) as string;
}

async function challenge() {
  await withBrowser(kernel, {
    block: 'site-access',
    create: {
      challenge_handling: { enabled: true },
      proxy: { mode: 'auto' },
      telemetry: { browser: { captcha: { enabled: true } } }, // reports what the solver did
    },
  }, async (browser) => {
    const id = browser.session_id;
    const since = new Date().toISOString();
    await run(id, `await page.goto(${JSON.stringify(CAPTCHA_DEMO)})`);

    // Nothing here touches the CAPTCHA. Kernel's solver works on its own, so the script only waits for the answer.
    const deadline = Date.now() + CAPTCHA_WAIT * 1000;
    let solved = false;
    while (!solved && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 2000));
      solved = Boolean(await run(id, `return page.locator('#g-recaptcha-response').inputValue()`));
    }

    for await (const { event } of kernel.browsers.telemetry.events(id, { since, limit: 100 })) {
      if (event.type === 'captcha_solve_result' || event.type === 'captcha_challenge_result') {
        console.log(`${event.type}: ${event.data?.status} after ${((event.data?.duration_ms ?? 0) / 1000).toFixed(1)} s`);
      }
    }
    if (!solved) throw new Error(`Not solved within ${CAPTCHA_WAIT} seconds`);

    // "Solved" only means there is an answer. The site decides whether to accept it, so submit the form and read the reply.
    const reply = await run(id, `
      await page.click('#recaptcha-demo-submit');
      await page.waitForLoadState();
      return page.innerText('body');
    `) as string;
    console.log(`the site says: ${reply.trim().split('\n')[0]}`);
    if (!/success/i.test(reply)) throw new Error('The site did not accept the answer');
  });
}

async function run(browser: string, code: string): Promise<unknown> {
  const res = await kernel.browsers.playwright.execute(browser, { code, timeout_sec: 30 });
  if (!res.success) throw new Error(res.error ?? 'script failed');
  return res.result;
}
