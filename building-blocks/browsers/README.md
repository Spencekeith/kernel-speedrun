# Browsers

Start a browser in Kernel's cloud, open a page and read something back.

**Features used:** [Browsers](https://www.kernel.sh/docs/browsers/platform.md), [Playwright execution](https://www.kernel.sh/docs/browsers/playwright-execution.md)

## Run it

From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/browsers/run.ts              # the script runs next to the browser
npx tsx building-blocks/browsers/run.ts --cdp        # Playwright runs on your machine instead
npx tsx building-blocks/browsers/run.ts --headless   # no display, no live view
npx tsx building-blocks/browsers/run.ts --replay     # save an MP4 to replays/
```

Add a URL to open something other than example.com.

## How it works

There are two ways to drive the browser, and this script does both:

- **Next to the browser (default).** The Playwright script is sent to Kernel and runs on the same machine as the browser. One request goes out and one result comes back.
- **Over CDP (`--cdp`).** Playwright runs on your machine and sends each command to the browser over a websocket. This suits an existing Playwright project, because only the connection line changes.

Either way, the browser is deleted when the script finishes, even if it fails.
