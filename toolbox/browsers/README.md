# Browsers

Kernel docs: [Platform](https://www.kernel.sh/docs/browsers/platform.md), [Playwright execution](https://www.kernel.sh/docs/browsers/playwright-execution.md)

<!-- Spencer writes these after the quiz. One or two sentences each. The site shows them as written. -->

**What it is.**

**How it works.**

**When I'd skip it.**

## Run it

```bash
npx tsx toolbox/browsers/run.ts              # Playwright runs next to the browser
npx tsx toolbox/browsers/run.ts --cdp        # Playwright runs here, over CDP
npx tsx toolbox/browsers/run.ts --headless   # no display, no live view
npx tsx toolbox/browsers/run.ts --replay     # save an MP4 to replays/
```

## Explain cold

- What a cloud browser is.
- Playwright versus CDP.
- Why not run it on a laptop.
