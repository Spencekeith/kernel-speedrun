// Workload identity federation: use Kernel from GitHub Actions with no API key stored anywhere.
// .github/workflows/workload-identity.yml runs this. It can't run on your own machine, because GitHub vouches for the job.
import Kernel from '@onkernel/sdk';
import { withBrowser } from '../../lib/kernel.js';

if (process.env.KERNEL_API_KEY) throw new Error('KERNEL_API_KEY is set, so the SDK would use that instead.');
if (!process.env.KERNEL_FEDERATION_RULE_ID) throw new Error('KERNEL_FEDERATION_RULE_ID is not set. The README explains where it comes from.');

// The SDK gets a signed token from GitHub and trades it for a Kernel token that lasts a few minutes.
const kernel = new Kernel();

await withBrowser(kernel, { block: 'workload-identity', headless: true }, async (browser) => {
  const res = await kernel.browsers.playwright.execute(browser.session_id, {
    code: `await page.goto('https://example.com/'); return page.title();`,
  });
  if (!res.success) throw new Error(res.error ?? 'script failed');
  console.log(`open a page with no API key: ${res.result}`);
});
