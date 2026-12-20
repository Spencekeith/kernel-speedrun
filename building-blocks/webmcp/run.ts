// WebMCP: use the tools a site offers to agents, instead of working out what to click.
//
//   npx tsx building-blocks/webmcp/run.ts <site>
//
// <site> is where the mock shop is deployed, for example https://your-site.vercel.app.
// It can't be localhost: the browser runs in Kernel's cloud.
import { client, withBrowser } from '../../lib/kernel.js';

const site = process.argv.slice(2).find((a) => a.startsWith('https://'));
if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
const shopUrl = new URL('/mock-shop', site).href;
const kernel = client();

await withBrowser(kernel, { block: 'webmcp' }, async ({ session_id: browser }) => {
  await run(browser, `await page.goto(${JSON.stringify(shopUrl)})`);
  console.log('\nthe shop offers');
  for (const { tool } of await toolsOn(browser, shopUrl)) console.log(`  ${tool.name}: ${tool.description}`);

  const { products } = await call(browser, 'search_products', { query: 'notebook' }) as { products: { id: string; name: string; cents: number }[] };
  console.log('\nsearch_products "notebook"');
  for (const p of products) console.log(`  ${p.name}, ${dollars(p.cents)}`);
  if (!products.length) throw new Error('The shop has no notebooks');

  const added = await call(browser, 'add_to_cart', { id: products[0].id }) as { total_cents: number };
  console.log(`\nadd_to_cart "${products[0].name}"`);
  console.log(`  the tool says the total is ${dollars(added.total_cents)}`);
  // The site wrote that answer, so check the page as well.
  const onPage = Number(await run(browser, `return page.locator('#total').getAttribute('data-cents')`));
  console.log(`  the page says the total is ${dollars(onPage)}`);
  if (onPage !== added.total_cents) throw new Error('The tool and the page disagree');

  // Most sites don't offer any tools. Then you're back to using the page itself.
  await run(browser, `await page.goto('https://example.com/')`);
  console.log(`\nexample.com offers ${(await toolsOn(browser, 'https://example.com/')).length} tools`);
});

// The tools offered by one page. The list covers every tab and frame, and names can repeat, so check where each came from.
async function toolsOn(browser: string, page: string) {
  const { tools } = await kernel.browsers.webmcp.listTools(browser);
  return tools.filter((t) => t.source.page_url === page && !t.source.frame);
}

async function call(browser: string, name: string, input: Record<string, unknown>): Promise<unknown> {
  const tool = (await toolsOn(browser, shopUrl)).find((t) => t.tool.name === name);
  if (!tool) throw new Error(`The shop doesn't offer ${name}`);
  // No automatic retries: the first try may have worked even if the answer got lost.
  const result = await kernel.browsers.webmcp.invokeTool(browser, { tool_ref: tool.tool_ref, input, timeout_sec: 10 }, { maxRetries: 0 });
  if (result.status !== 'completed') throw new Error(`${name}: ${result.status} ${result.error_text ?? ''}`);
  return result.output;
}

async function run(browser: string, code: string): Promise<unknown> {
  const res = await kernel.browsers.playwright.execute(browser, { code, timeout_sec: 30 });
  if (!res.success) throw new Error(res.error ?? 'script failed');
  return res.result;
}

function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
