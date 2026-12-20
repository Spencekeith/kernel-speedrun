// Computer controls: Claude uses a website from screenshots, with a mouse and keyboard.
// It signs in to the mock payer portal and reports the claims that haven't been paid.
//
//   npx tsx building-blocks/computer-controls/run.ts <site>
//
// Needs ANTHROPIC_API_KEY as well as KERNEL_API_KEY. Each run uses Claude, which costs money.
// <site> is where the mock payer portal is deployed, for example https://your-site.vercel.app.
// It can't be localhost: the browser runs in Kernel's cloud.
import Anthropic from '@anthropic-ai/sdk';
import { client, withBrowser } from '../../lib/kernel.js';
import { ACCOUNT } from '../../site/api/_claims.js';
import { KernelComputer, SCREEN } from './toolset.js';

const MODEL = 'claude-opus-5-5';
const MAX_TURNS = 20; // stop here if Claude gets lost
const PLACEHOLDER = '{{password}}'; // Claude types this, and the toolset swaps in the real password

const site = process.argv.slice(2).find((a) => a.startsWith('https://'));
if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
const portal = new URL('/mock-portal', site);

const TASK = `The screen shows a payer portal's login page.
1. Sign in with the email address ${ACCOUNT.email} and the password ${PLACEHOLDER}. Type the password exactly as written here, in one go. It is replaced with the real one.
2. Read the claims table and reply with every claim that hasn't been paid: its number, its status and the note, one per line.
Take a screenshot after each step to check that it worked. If you can't finish, say what stopped you.`;

const kernel = client();
const claude = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

await withBrowser(kernel, {
  block: 'computer-controls',
  replay: true,
  // Kiosk mode hides the address bar and tabs, so there's nothing to click or type into except the page.
  create: { viewport: SCREEN, kiosk_mode: true },
}, async (browser) => {
  // The browser REPL keeps what it's given. onPortal() is defined once here and called again below.
  await repl(`
    const onPortal = async () => new URL((await pageInfo()).url).origin === ${JSON.stringify(portal.origin)};
    await gotoUrl(${JSON.stringify(portal.href)});
    await waitForLoad();
  `);

  const computer = new KernelComputer(kernel, browser.session_id, { [PLACEHOLDER]: ACCOUNT.password }, {
    // Runs before every action. Typing is only allowed while the browser is on the portal.
    confirm: async ({ member, input }) => {
      const typing = member === 'type' || member === 'key';
      const allowed = !typing || (await repl('repl.write(String(await onPortal()))')) === 'true';
      console.log(`  ${allowed ? '' : 'refused: '}${member} ${JSON.stringify(input)}`);
      return allowed;
    },
  });

  // The SDK runs the loop: ask Claude, carry out its actions, send back the results, until it stops asking.
  const runner = claude.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 8000,
    max_iterations: MAX_TURNS,
    cache_control: { type: 'ephemeral' }, // each turn resends the whole conversation, so cache it
    tools: [computer],
    messages: [{ role: 'user', content: TASK }],
  });
  let turns = 0;
  const tokens = { in: 0, cached: 0, out: 0 };
  for await (const { usage } of runner) {
    turns += 1;
    tokens.in += usage.input_tokens + (usage.cache_creation_input_tokens ?? 0);
    tokens.cached += usage.cache_read_input_tokens ?? 0;
    tokens.out += usage.output_tokens;
  }
  const last = await runner.done();
  if (last.stop_reason !== 'end_turn') throw new Error(`Claude didn't finish: ${last.stop_reason}`);
  const answer = last.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n');
  console.log(`\n${answer}\n`);
  console.log(`${turns} turns, ${tokens.in} tokens in, ${tokens.cached} from cache, ${tokens.out} out`);

  // Claude's word isn't proof. Read the same table from the page's HTML and compare.
  const unpaid: string[] = JSON.parse(await repl(`
    const unpaid = await js(\`[...document.querySelectorAll('#claims tbody tr')]
      .filter((row) => row.cells[3].textContent !== 'Paid').map((row) => row.cells[0].textContent)\`);
    repl.write(JSON.stringify(unpaid));
  `));
  if (!unpaid.length) throw new Error('No unpaid claims on the page, so Claude never reached the claims table.');
  const missed = unpaid.filter((claim) => !answer.includes(claim));
  console.log(missed.length ? `check failed: the answer is missing ${missed.join(', ')}` : `checked: all ${unpaid.length} unpaid claims are in the answer`);
  if (missed.length) process.exitCode = 1;

  async function repl(code: string): Promise<string> {
    const res = await kernel.browsers.repl(browser.session_id, { code });
    if (!res.success) throw new Error(res.error ?? 'REPL call failed');
    return (res.content ?? []).map((item) => (item.type === 'text' ? item.text : '')).join('');
  }
});
