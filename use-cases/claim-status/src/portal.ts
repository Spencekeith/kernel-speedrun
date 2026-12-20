// Everything that touches a browser: open one, sign in from the vault, read the tables, save the recording.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import Kernel from '@onkernel/sdk';
import type { Payer } from './payers.js';
import type { Table } from './verify.js';

const VAULT = 'speedrun-logins'; // the same vault and login as the Logins building block
const ITEM = 'mock-portal'; // the three mock portals share one made-up account. Real ones would have an item each.

export type Page = { tables: Table[] } | { stuck: string };

// Finds the portal login in the vault. If it isn't there, Kernel hosts a form for a person to fill in.
export async function loginFromVault(kernel: Kernel): Promise<string> {
  const vault = await kernel.vaults.upsert({ name: VAULT });
  let item = await kernel.vaults.items.upsert(ITEM, {
    id_or_name: vault.id,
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
    if (minutes === 0 && item.type === 'credential') console.log(`enter the portal login here: ${item.action?.url}`);
    item = await kernel.vaults.items.retrieve(ITEM, { id_or_name: vault.id, wait: 60 }, { timeout: 90_000 });
  }
  return vault.id;
}

// Opens one portal in its own browser and returns the tables on its claims page, or where it got stuck.
export async function readPortal(kernel: Kernel, vaultId: string, site: string, payer: Payer, recordTo?: string): Promise<{ page: Page; recording?: string }> {
  const browser = await kernel.browsers.create({
    start_replay: !!recordTo,
    timeout_seconds: 300, // Kernel deletes it after this long with nothing connected, if this script dies
    vaults: [{ id: vaultId }],
    network: { allowed_hosts: [new URL(site).hostname] }, // signed in to a payer, so it can't reach anywhere else
    tags: { app: 'kernel-speedrun', useCase: 'claim-status', payer: payer.name.replace(/\s+/g, '-') },
  });
  let page: Page;
  let recording: string | undefined;
  try {
    page = await signInAndRead(kernel, vaultId, browser.session_id, site, payer);
  } finally {
    if (recordTo && browser.replay) recording = await saveRecording(kernel, browser.session_id, browser.replay.replay_id, recordTo);
    await kernel.browsers.deleteByID(browser.session_id).catch((e) => console.warn(`browser not deleted: ${(e as Error).message}`));
  }
  return { page, recording };
}

async function signInAndRead(kernel: Kernel, vaultId: string, id: string, site: string, payer: Payer): Promise<Page> {
  const loginUrl = new URL(payer.loginPath, site).href;
  const claimsUrl = new URL(payer.claimsPath, site).href;
  const run = async <T>(code: string): Promise<T> => {
    const res = await kernel.browsers.playwright.execute(id, { code, timeout_sec: 60 });
    if (!res.success) throw new Error(res.error ?? 'script failed');
    return res.result as T;
  };

  const fields = await run<boolean>(`
    await page.goto(${JSON.stringify(loginUrl)}, { waitUntil: 'domcontentloaded' });
    return await page.locator('#email').count() === 1 && await page.locator('#password').count() === 1;
  `);
  if (!fields) return { stuck: 'the login page has changed' };

  // Kernel types the login into the page. This script never sees the password.
  const fill = await kernel.vaults.items.performOperation(ITEM, {
    id_or_name: vaultId,
    type: 'fill',
    browser_id: id,
    page_url: loginUrl,
    fields: [{ field: 'email', selector: '#email' }, { field: 'password', selector: '#password' }],
  }, { maxRetries: 0 }); // it types into a live form, so never retry blindly
  if (fill.type !== 'fill' || fill.status !== 'completed') return { stuck: 'the login could not be filled in' };

  const landed = await run<{ url: string; wantsCode: boolean }>(`
    await page.click('button[type=submit]');
    await page.waitForLoadState('domcontentloaded');
    return { url: page.url(), wantsCode: await page.locator('input[autocomplete="one-time-code"]').count() > 0 };
  `);
  if (landed.wantsCode) return { stuck: 'the portal wants a code from someone\'s phone. Sign in by hand to check these' };
  if (landed.url !== claimsUrl) return { stuck: 'signing in didn\'t lead to the claims page' };

  return run<Page>(`
    return { tables: await page.$$eval('table', (tables) => tables.map((t) => {
      const clean = (cell) => cell.textContent.replace(/\\s+/g, ' ').trim();
      return {
        headings: [...t.querySelectorAll('thead th')].map(clean),
        rows: [...t.querySelectorAll('tbody tr')].map((r) => [...r.cells].map(clean)),
      };
    })) };
  `);
}

async function saveRecording(kernel: Kernel, browserId: string, replayId: string, file: string): Promise<string | undefined> {
  try {
    await kernel.browsers.replays.stop(replayId, { id_or_name: browserId });
    const video = await kernel.browsers.replays.download(replayId, { id_or_name: browserId });
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(await video.arrayBuffer()));
    return file;
  } catch (e) {
    console.warn(`recording not saved: ${(e as Error).message}`);
    return undefined;
  }
}
