// API keys: make a key that can only use browsers, and see what happens when it tries anything else.
//
//   npx tsx building-blocks/api-keys/run.ts
//
// Creates one key in your Kernel account. It lasts an hour at most, and the script deletes it at the end.
import Kernel from '@onkernel/sdk';
import { client, defaultProject, withBrowser } from '../../lib/kernel.js';

const kernel = client(); // your own key
const project = await defaultProject(kernel);

const key = await kernel.apiKeys.create({
  name: `speedrun-api-keys-${Date.now()}`,
  project_id: project,
  expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  policy: {
    // Anything not listed here is refused.
    statements: ['browsers:create', 'browsers:use', 'browsers:delete'].map((action) => ({ action, resource: `projects/${project}/*` })),
  },
});
const limited = new Kernel({ apiKey: key.key }); // never print key.key

let deleted = false;
try {
  await withBrowser(limited, { block: 'api-keys', headless: true }, async (browser) => {
    const res = await limited.browsers.playwright.execute(browser.session_id, {
      code: `await page.goto('https://example.com/'); return page.title();`,
    });
    if (!res.success) throw new Error(res.error ?? 'script failed');
    console.log(`open a page: ${res.result}`);
  });

  // Looking up one thing it has no right to see is refused. A list isn't: it leaves those things out.
  const lookup = await attempt(() => limited.apiKeys.retrieve(key.id));
  console.log(`look up an API key: ${lookup}`);
  console.log(`list API keys: the limited key sees ${await count(limited)}, your own key sees ${await count(kernel)}`);
  if (lookup === 'allowed') throw new Error('The limited key could look up an API key. It should not be able to.');

  await kernel.apiKeys.delete(key.id);
  deleted = true;
  console.log('key deleted');
  console.log(`use it again: ${await attempt(() => limited.browsers.list())}`);
} finally {
  if (!deleted) await kernel.apiKeys.delete(key.id);
}

async function attempt(request: () => PromiseLike<unknown>): Promise<string> {
  try {
    await request();
    return 'allowed';
  } catch (e) {
    const { status } = e as { status?: number };
    if (status !== 401 && status !== 403) throw e;
    return `refused (${status})`;
  }
}

async function count(from: Kernel): Promise<number> {
  let n = 0;
  for await (const _ of from.apiKeys.list()) n++;
  return n;
}
