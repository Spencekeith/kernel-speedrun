# Live view and replays

A script gets stuck at a login page, a person steps in and signs in, and the script finishes the job. The session is saved as a video.

**Features used:** [Live view](https://www.kernel.sh/docs/browsers/live-view.md), [Replays](https://www.kernel.sh/docs/browsers/replays.md)

## Run it

It uses the mock payer portal in `site/mock-portal`. Kernel's browsers run in the cloud and can't reach your machine, so use a deployed copy of the site. From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/live-view/run.ts https://your-site.vercel.app
```

The script prints a live view link and waits. Open it and sign in with the mock account from [`site/api/_claims.js`](../../site/api/_claims.js). The script notices, reads the claims and saves the video to `replays/`.

## How it works

1. Every browser with a display comes with a **live view** link. Whoever opens it sees the browser and can use its mouse and keyboard.
2. The script also makes a second link with `scope: 'read'`, which shows the browser but doesn't accept input. It expires after ten minutes.
3. While the person works, the script checks every so often whether the claims page has appeared.
4. The **replay** starts with the browser and stops at the end. The script downloads it before deleting the browser.

## Before you use this for real

- A live view link works for anyone who has it. Send it only to the person who needs it, with an expiry.
- The recording shows what was on screen, including anything typed into a normal text box. Start and stop the replay around the parts you want to keep.
- Headless browsers have no display, so they have no live view.
