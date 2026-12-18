// Logins: sign in without this code ever holding the password, then skip the login next time.
// Run it twice. The first run signs in. The second is already signed in.
//
//   npx tsx building-blocks/logins/run.ts <site>            vault + profile: this script runs the login
//   npx tsx building-blocks/logins/run.ts <site> --managed  managed auth: Kernel runs the login
//   npx tsx building-blocks/logins/run.ts --reset           delete everything this script saved in Kernel
//
// <site> is where the mock payer portal is deployed, for example https://your-site.vercel.app.
// It can't be localhost: the browser runs in Kernel's cloud.
import Kernel, { ConflictError, NotFoundError } from '@onkernel/sdk';
import { client, withBrowser } from '../../lib/kernel.js';

const NAME = 'speedrun-logins'; // names the vault and the profile in Kernel
const MANAGED = 'speedrun-logins-managed'; // managed auth gets its own profile, so the two don't mix
const ITEM = 'mock-portal'; // the login inside the vault
const COLUMNS = ['claim', 'serviceDate', 'billed', 'status', 'note'];

const args = process.argv.slice(2);
const kernel = client();

if (args.includes('--reset')) {
  await reset();
  process.exit();
}

const site = args.find((a) => a.startsWith('https://'));
if (!site) throw new Error('Pass the address of the deployed site, starting with https://');
const loginUrl = new URL('/mock-portal', site).href;
const claimsUrl = new URL('/mock-portal/claims', site).href;

if (args.includes('--managed')) await managedAuth();
else await vaultAndProfile();

// ---- Vault + profile: this script runs the login ----
async function vaultAndProfile() {
  const vault = await kernel.vaults.upsert({ name: NAME });
  await passwordInVault(vault.id);
  await kernel.profiles.create({ name: NAME }).catch(ignore(ConflictError)); // fine if it already exists

  await withBrowser(kernel, {
    block: 'logins',
    // save_changes writes cookies back to the profile when the browser is deleted.
    create: { vaults: [{ id: vault.id }], profile: { name: NAME, save_changes: true } },
  }, async (browser) => {
    // The portal sends anyone without a session back to its login page.
    let landed = await open(browser.session_id, claimsUrl);
    if (landed === claimsUrl) {
      console.log('already signed in, from the saved profile');
    } else {
      console.log('not signed in, filling the login from the vault');
      await fill(vault.id, browser.session_id);
      landed = await run<string>(browser.session_id, `
        await page.click('button[type=submit]');
        await page.waitForLoadState('domcontentloaded');
        return page.url();
      `);
      if (landed !== claimsUrl) throw new Error('The portal turned the login down. Run with --reset, then try the password again.');
      console.log('signed in');
    }
    console.table(await readClaims(browser.session_id), COLUMNS);
  });
}

// Makes sure the vault holds the login. If it doesn't, Kernel hosts a form for a person to fill in.
async function passwordInVault(vaultId: string) {
  let item = await kernel.vaults.items.upsert(ITEM, {
    id_or_name: vaultId,
    type: 'credential',
    spec: {
      provider: 'kernel',
      description: 'Mock payer portal',
      fields: [
        { name: 'email', label: 'Email address', type: 'email', sensitive: false },
        { name: 'password', label: 'Password', type: 'password', sensitive: true },
      ],
    },
  });
  for (let minutes = 0; item.state.status !== 'ready'; minutes++) {
    if (minutes === 10) throw new Error('Gave up waiting for the login. Run it again for a new link.');
    // Anyone with this link can fill in the form, so a real app would show it only to the account's owner.
    if (minutes === 0 && item.type === 'credential') console.log(`enter the portal login here: ${item.action?.url}`);
    item = await kernel.vaults.items.retrieve(ITEM, { id_or_name: vaultId, wait: 60 }, { timeout: 90_000 });
  }
}

// Kernel types the values into the page. All that comes back is whether each field was filled.
async function fill(vaultId: string, browserId: string) {
  const result = await kernel.vaults.items.performOperation(ITEM, {
    id_or_name: vaultId,
    type: 'fill',
    browser_id: browserId,
    page_url: loginUrl, // must match the open page exactly
    fields: [
      { field: 'email', selector: '#email' },
      { field: 'password', selector: '#password' },
    ],
  }, { maxRetries: 0 }); // it types into a live form, so never retry blindly
  if (result.type !== 'fill' || result.status !== 'completed') throw new Error(`fill did not complete: ${JSON.stringify(result)}`);
  console.log(`fill: ${result.status}`);
}

// ---- Managed auth: Kernel runs the login ----
async function managedAuth() {
  const domain = new URL(site!).hostname;
  let connection = await findConnection(domain);
  connection ??= await kernel.auth.connections.create({ domain, profile_name: MANAGED, login_url: loginUrl });

  if (connection.status === 'AUTHENTICATED') {
    console.log('already signed in, kept by managed auth');
  } else {
    const login = await kernel.auth.connections.login(connection.id);
    console.log(`sign in here (the link opens once): ${login.hosted_url}`);
    let status = '';
    for await (const event of await kernel.auth.connections.follow(connection.id)) {
      if (event.event === 'managed_auth_state') status = event.flow_status;
    }
    if (status !== 'SUCCESS') throw new Error(`managed auth ended with: ${status || 'no result'}`);
    console.log('signed in');
  }

  await withBrowser(kernel, { block: 'logins', create: { profile: { name: MANAGED } } }, async (browser) => {
    const landed = await open(browser.session_id, claimsUrl);
    if (landed !== claimsUrl) throw new Error('The saved session no longer works. Kernel may not have noticed yet.');
    console.table(await readClaims(browser.session_id), COLUMNS);
  });
}

async function findConnection(domain?: string) {
  for await (const c of kernel.auth.connections.list({ profile_name: MANAGED })) if (!domain || c.domain === domain) return c;
  return undefined;
}

// ---- Shared by both ----
async function run<T>(browserId: string, code: string): Promise<T> {
  const res = await kernel.browsers.playwright.execute(browserId, { code, timeout_sec: 60 });
  if (!res.success) throw new Error(res.error ?? 'script failed');
  return res.result as T;
}

function open(browserId: string, url: string) {
  return run<string>(browserId, `await page.goto(${JSON.stringify(url)}, { waitUntil: 'domcontentloaded' }); return page.url();`);
}

function readClaims(browserId: string) {
  return run<Record<string, string>[]>(browserId, `
    return page.$$eval('#claims tbody tr', (rows) => rows.map((row) => {
      const [claim, serviceDate, billed, status, note] = [...row.cells].map((cell) => cell.textContent);
      return { claim, serviceDate, billed, status, note };
    }));
  `);
}

function ignore(kind: new (...a: any[]) => Error) {
  return (e: unknown) => { if (!(e instanceof kind)) throw e; };
}

// Only touches the names this script created.
async function reset() {
  for (let c = await findConnection(); c; c = await findConnection()) await kernel.auth.connections.delete(c.id);
  for (const name of [NAME, MANAGED]) await kernel.profiles.delete(name).catch(ignore(NotFoundError));
  await kernel.vaults.delete(NAME).catch(ignore(NotFoundError));
  console.log('deleted the vault, the profiles and the managed auth connection');
}
