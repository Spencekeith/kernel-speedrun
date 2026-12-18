// MCP server: give Claude a Kernel browser as a set of ready-made tools, instead of writing the tools yourself.
// Claude opens a browser, finds the cheapest travel book in a practice shop and reports it.
//
//   npx tsx building-blocks/mcp-and-eve/run.ts
//
// Needs ANTHROPIC_API_KEY as well as KERNEL_API_KEY. Each run uses Claude, which costs money.
import Anthropic from '@anthropic-ai/sdk';
import { mcpTools } from '@anthropic-ai/sdk/helpers/beta/mcp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { client } from '../../lib/kernel.js';

const MODEL = 'claude-opus-5-5';
const MAX_TURNS = 15; // stop here if Claude gets lost
// The server offers about 40 tools, including ones that create API keys and manage payment cards.
// Claude only gets these two.
const ALLOWED = ['manage_browsers', 'execute_playwright_code'];

const SHOP = 'https://books.toscrape.com/catalogue/category/books/travel_2/index.html'; // a site made for practising on
const TASK = `Open ${SHOP} in a Kernel browser and find the cheapest book listed. Delete the browser when you're done. Reply with only the book's full title and its price.`;

const kernel = client(); // also loads .env
const RUN = { app: 'kernel-speedrun', block: 'mcp-and-eve', run: String(Date.now()) };

const mcp = new Client({ name: 'kernel-speedrun', version: '0.1.0' });
await mcp.connect(new StreamableHTTPClientTransport(new URL('https://mcp.onkernel.com/mcp'), {
  // The key goes to Kernel only. Claude never sees it.
  requestInit: { headers: { authorization: `Bearer ${process.env.KERNEL_API_KEY}` } },
}));

try {
  const { tools } = await mcp.listTools();
  const allowed = tools.filter((tool) => ALLOWED.includes(tool.name));
  console.log(`Kernel's MCP server offers ${tools.length} tools. Claude gets ${allowed.length}: ${allowed.map((t) => t.name).join(', ')}\n`);
  if (allowed.length !== ALLOWED.length) throw new Error('A tool this script needs is missing from the server');

  const runner = new Anthropic().beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 8000,
    max_iterations: MAX_TURNS,
    cache_control: { type: 'ephemeral' }, // the tool descriptions are long and resent each turn, so cache them
    tools: mcpTools(allowed, { callTool }),
    messages: [{ role: 'user', content: TASK }],
  });
  const tokens = { in: 0, cached: 0, out: 0 };
  for await (const { usage } of runner) {
    tokens.in += usage.input_tokens + (usage.cache_creation_input_tokens ?? 0);
    tokens.cached += usage.cache_read_input_tokens ?? 0;
    tokens.out += usage.output_tokens;
  }
  const last = await runner.done();
  if (last.stop_reason !== 'end_turn') throw new Error(`Claude didn't finish: ${last.stop_reason}`);
  const answer = last.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n');
  console.log(`\n${answer}\n`);
  console.log(`${tokens.in} tokens in, ${tokens.cached} from cache, ${tokens.out} out`);

  // Claude's word isn't proof. Read the same page without it and compare.
  const cheapest = await readCheapest();
  const right = answer.includes(cheapest.title) && answer.includes(cheapest.price);
  console.log(right ? 'checked: that is the cheapest one' : `check failed: expected ${cheapest.title}, ${cheapest.price}`);
  if (!right) process.exitCode = 1;
} finally {
  await mcp.close();
  // Claude was asked to delete its browser. Make sure.
  for await (const browser of kernel.browsers.list({ tags: RUN })) {
    await kernel.browsers.deleteByID(browser.session_id);
    console.log(`deleted a browser Claude left open: ${browser.session_id}`);
  }
}

// Every call Claude makes passes through here on its way to Kernel.
async function callTool(call: { name: string; arguments?: Record<string, unknown> }) {
  const args = { ...call.arguments };
  if (call.name === 'manage_browsers') {
    if (!['create', 'get', 'delete'].includes(String(args.action))) {
      console.log(`  refused: ${call.name} ${args.action}`);
      return { isError: true, content: [{ type: 'text' as const, text: `"${args.action}" is not allowed here.` }] };
    }
    // Label the browser so the script can find it again if Claude forgets it.
    if (args.action === 'create') Object.assign(args, { tags: RUN, timeout_seconds: 120 });
  }
  console.log(`  ${call.name} ${args.action ?? String(args.code).replace(/\s+/g, ' ').slice(0, 110)}`);
  return await mcp.callTool({ name: call.name, arguments: args }) as Awaited<ReturnType<Parameters<typeof mcpTools>[1]['callTool']>>;
}

async function readCheapest() {
  const html = await (await fetch(SHOP)).text();
  const books = [...html.matchAll(/<h3><a [^>]*title="([^"]+)"[\s\S]*?class="price_color">[^\d]*([\d.]+)/g)]
    .map(([, title, price]) => ({ title: title.replaceAll('&#39;', "'").replaceAll('&amp;', '&'), price }));
  if (!books.length) throw new Error('Could not read the shop page to check the answer');
  return books.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
}
