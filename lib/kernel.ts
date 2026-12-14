// Shared by every level: the Kernel client, one browser session, and its recording.
import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import Kernel from '@onkernel/sdk';

export function client(): Kernel {
  if (!process.env.KERNEL_API_KEY) {
    throw new Error('KERNEL_API_KEY is not set. Copy .env.example to .env and add your key.');
  }
  return new Kernel(); // reads KERNEL_API_KEY from the environment
}

export interface SessionOpts {
  level: string; // "browsers": used as a tag on the session and in the replay file name
  headless?: boolean; // no display: cheaper, but no live view
  replay?: boolean; // record the session as an MP4
  timeoutSeconds?: number; // Kernel deletes the browser after this long with nothing connected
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
    tags: { app: 'kernel-gauntlet', level: opts.level },
  });
  console.log(`browser ${browser.session_id} ready in ${Date.now() - started} ms (${browser.headless ? 'headless' : 'headful'})`);
  if (browser.browser_live_view_url) console.log(`live view: ${browser.browser_live_view_url}`);
  try {
    return await fn(browser);
  } finally {
    const file = await saveReplay(kernel, browser, opts.level);
    if (file) console.log(`replay: ${file}`);
    await kernel.browsers.deleteByID(browser.session_id).catch(() => {});
  }
}

// Stops the recording and downloads it to replays/. Must run before the browser is deleted.
async function saveReplay(kernel: Kernel, browser: Browser, level: string): Promise<string | undefined> {
  const replayId = browser.replay?.replay_id;
  if (!replayId) return undefined;
  try {
    await kernel.browsers.replays.stop(replayId, { id_or_name: browser.session_id });
    const video = await kernel.browsers.replays.download(replayId, { id_or_name: browser.session_id });
    await mkdir('replays', { recursive: true });
    const file = `replays/${level}-${new Date().toISOString().replace(/[:.]/g, '-')}.mp4`;
    await writeFile(file, Buffer.from(await video.arrayBuffer()));
    return file;
  } catch (e) {
    console.warn(`replay not saved: ${e instanceof Error ? e.message : e}`);
    return undefined;
  }
}
