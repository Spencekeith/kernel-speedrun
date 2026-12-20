// Payments: fill in a checkout from a Kernel vault, so whatever drives the browser is never handed the card number.
// It shops in a mock shop with a fake test card. No real card, no real money.
//
//   npx tsx building-blocks/payments/run.ts <site>                       the whole purchase
//   npx tsx building-blocks/payments/run.ts <site> --stop-before-paying  fill the cart, check the total, stop
//
// <site> is where the mock shop is deployed, for example https://your-site.vercel.app.
// It can't be localhost: the browser runs in Kernel's cloud.
import type { KernelSingleUseCard } from '@onkernel/sdk/resources/vaults/items';
import { client, withBrowser } from '../../lib/kernel.js';

const WANT = 'notebook';
const MAX_CENTS = 2000; // never pay more than this, whatever the shop says
const VAULT = 'speedrun-payments';
const FIELDS = [
  { field: 'billing_name', selector: '#name' },
  { field: 'number', selector: '#number' },
  { field: 'expiration', format: 'MM/YY', selector: '#expiry' },
  { field: 'cvc', selector: '#cvc' },
] as const;
// In a real system your backend gets this from a card issuer, one card per purchase.
// This is the public test number that payment companies publish. It can't be charged.
const TEST_CARD = { number: '4242424242424242', cvc: '123', exp_month: '11', exp_year: '2030', name: 'Test Shopper' };

const args = process.argv.slice(2);
const site = args.find((a) => a.startsWith('https://'));
if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
const shopUrl = new URL('/mock-shop', site).href;
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const kernel = client();
const vault = await kernel.vaults.upsert({ name: VAULT });
try {
  // A card has to belong to a wallet. This one holds no cards of its own.
  await kernel.vaults.items.upsert('wallet', { id_or_name: vault.id, type: 'wallet', spec: { provider: 'kernel' } });
  // The vault has to be attached when the browser is created.
  await withBrowser(kernel, { block: 'payments', create: { vaults: [{ id: vault.id }] } }, (browser) => shop(browser.session_id));
} finally {
  await kernel.vaults.delete(vault.id); // deletes the card details with it
  console.log('vault deleted');
}

async function shop(browser: string) {
  await run(browser, `await page.goto(${JSON.stringify(shopUrl)})`);

  // WebMCP: the shop offers tools to agents, so there's no need to work out which buttons to click.
  const { products } = await callTool(browser, 'search_products', { query: WANT }) as { products: { id: string; name: string; cents: number }[] };
  if (!products.length) throw new Error(`The shop has no ${WANT}`);
  const cheapest = products.reduce((a, b) => (b.cents < a.cents ? b : a));
  console.log(`found ${products.length}, cheapest: ${cheapest.name}, ${dollars(cheapest.cents)}`);
  await callTool(browser, 'add_to_cart', { id: cheapest.id });

  // Check the total on the page itself, not what the tool said, before there is a card to spend.
  const cents = Number(await run(browser, `return page.locator('#total').getAttribute('data-cents')`));
  if (!(cents > 0 && cents <= MAX_CENTS)) throw new Error(`The total is ${dollars(cents)}. The limit is ${dollars(MAX_CENTS)}.`);
  console.log(`total with shipping: ${dollars(cents)}, under the ${dollars(MAX_CENTS)} limit`);
  if (args.includes('--stop-before-paying')) return console.log('stopping before paying');

  // Store the card for this one purchase. Kernel only fills it in on this shop's site.
  const card = await kernel.vaults.items.upsert('card', {
    id_or_name: vault.id,
    type: 'card',
    spec: {
      provider: 'kernel',
      wallet: 'wallet',
      amount: cents,
      currency: 'usd',
      merchant_name: 'Mock shop',
      merchant_url: shopUrl,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      // SDK 0.165 only types the `reference` field here. Kernel's docs list the card fields too.
      single_use_card: TEST_CARD as KernelSingleUseCard,
    },
  });
  if (card.type !== 'card' || card.state.status !== 'ready') throw new Error('The card is not ready');
  console.log(`what Kernel gives back about the card: ${JSON.stringify('masks' in card.state ? card.state.masks : {})}`);

  const status = await fill(browser, shopUrl);
  console.log(`fill: ${status}`);
  if (status !== 'completed') throw new Error('Not every field was filled, so the order was not placed');

  // Submit once, then read what the shop says. The SDK retries failed calls twice unless told not to, and a retry could pay twice.
  const result = await run(browser, `
    await page.click('#checkout button[type=submit]');
    await page.waitForFunction(() => document.querySelector('#result').textContent);
    return page.textContent('#result');
  `, { maxRetries: 0 }) as string;
  console.log(`the shop says: ${result}`);
  if (!result.startsWith('Order MOCK-') || !result.includes(dollars(cents))) throw new Error('The order was not placed as expected');

  // The same card on any other site is refused.
  await run(browser, `await page.goto('https://example.com/')`);
  try {
    await fill(browser, 'https://example.com/');
  } catch (e) {
    const { status: code, message } = e as { status?: number; message: string };
    if (code !== 403) throw e;
    return console.log(`the same card on example.com: refused (${message})`);
  }
  throw new Error('Kernel tried to fill the card on another site. It should have refused.');
}

async function fill(browser: string, page_url: string): Promise<string> {
  const result = await kernel.vaults.items.performOperation('card', {
    id_or_name: vault.id, type: 'fill', browser_id: browser, page_url, fields: [...FIELDS],
  }, { maxRetries: 0 });
  if (result.type !== 'fill') throw new Error(`Expected a fill result, got ${result.type}`);
  return result.status;
}

async function callTool(browser: string, name: string, input: Record<string, unknown>): Promise<unknown> {
  const { tools } = await kernel.browsers.webmcp.listTools(browser);
  // Names aren't unique, so make sure the tool comes from the shop and not from a frame inside it.
  const tool = tools.find((t) => t.tool.name === name && t.source.page_url === shopUrl && !t.source.frame);
  if (!tool) throw new Error(`The shop doesn't offer ${name}. It offers: ${tools.map((t) => t.tool.name).join(', ') || 'nothing'}`);
  const result = await kernel.browsers.webmcp.invokeTool(browser, { tool_ref: tool.tool_ref, input, timeout_sec: 10 }, { maxRetries: 0 });
  if (result.status !== 'completed') throw new Error(`${name}: ${result.status} ${result.error_text ?? ''}`);
  return result.output;
}

async function run(browser: string, code: string, options?: { maxRetries: number }): Promise<unknown> {
  const res = await kernel.browsers.playwright.execute(browser, { code, timeout_sec: 30 }, options);
  if (!res.success) throw new Error(res.error ?? 'script failed');
  return res.result;
}
