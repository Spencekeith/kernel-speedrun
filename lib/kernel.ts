// Shared by the building blocks: the Kernel client, one browser session, and its recording.
import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import Kernel from '@onkernel/sdk';
import type { BrowserCreateParams } from '@onkernel/sdk/resources/browsers';

export function client(): Kernel {
  if (!process.env.KERNEL_API_KEY) {
    throw new Error('KERNEL_API_KEY is not set. Copy .env.example to .env and add your key.');
  }
  return new Kernel(); // reads KERNEL_API_KEY from the environment
}

export interface SessionOpts {
  block: string; // "browsers": used as a tag on the session and in the replay file name
  headless?: boolean; // no display: cheaper, but no live view
  replay?: boolean; // record the session as an MP4
  timeoutSeconds?: number; // Kernel deletes the browser after this long with nothing connected
  create?: Partial<BrowserCreateParams>; // anything else Kernel accepts, such as a profile or vaults
}

export type Browser = Awaited<ReturnType<Kernel['browsers']['create']>>;

// Creates a browser, hands it to `fn`, then saves the recording and deletes the browser,
// whether `fn` succeeded or threw.
export async function withBrowser<T>(kernel: Kernel, opts: SessionOpts, fn: (browser: Browser) => Promise<T>): Promise<T> {
  const started = Date.now();
  const browser = await kernel.browsers.create({
    headless: opts.headless ?? false,
    start_replay: opts.replay ?? false,
    timeout_seconds: opts.timeoutSeconds ?? 300,
    tags: { app: 'kernel-speedrun', block: opts.block },
    ...opts.create,
  });
  console.log(`browser ${browser.session_id} ready in ${Date.now() - started} ms (${browser.headless ? 'headless' : 'headful'})`);
  if (browser.browser_live_view_url) console.log(`live view: ${browser.browser_live_view_url}`);
  try {
    return await fn(browser);
  } finally {
    const file = await saveReplay(kernel, browser, opts.block);
    if (file) console.log(`replay: ${file}`);
    await kernel.browsers.deleteByID(browser.session_id).catch((e) => {
      console.warn(`browser not deleted, so a profile may not be saved: ${e instanceof Error ? e.message : e}`);
    });
  }
}

// Permissions are written per project. This finds the only project, or the one called "default".
export async function defaultProject(kernel: Kernel): Promise<string> {
  const projects = [];
  for await (const p of kernel.projects.list()) projects.push(p);
  const chosen = projects.length === 1 ? projects[0] : projects.find((p) => p.name.toLowerCase() === 'default');
  if (!chosen) throw new Error(`Can't tell which project to use: ${projects.map((p) => p.name).join(', ')}`);
  return chosen.id;
}

// Stops the recording and downloads it to replays/. Must run before the browser is deleted.
async function saveReplay(kernel: Kernel, browser: Browser, block: string): Promise<string | undefined> {
  const replayId = browser.replay?.replay_id;
  if (!replayId) return undefined;
  try {
    await kernel.browsers.replays.stop(replayId, { id_or_name: browser.session_id });
    const video = await kernel.browsers.replays.download(replayId, { id_or_name: browser.session_id });
    await mkdir('replays', { recursive: true });
    const file = `replays/${block}-${new Date().toISOString().replace(/[:.]/g, '-')}.mp4`;
    await writeFile(file, Buffer.from(await video.arrayBuffer()));
    return file;
  } catch (e) {
    console.warn(`replay not saved: ${e instanceof Error ? e.message : e}`);
    return undefined;
  }
}
