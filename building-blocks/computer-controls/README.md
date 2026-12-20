# Computer controls

Claude uses a website the way a person would: it looks at the screen and uses the mouse and keyboard. It signs in to a mock payer portal and reports the claims that haven't been paid.

**Features used:** [Computer controls](https://www.kernel.sh/docs/browsers/computer-controls.md), [Browser REPL](https://www.kernel.sh/docs/browsers/repl.md)

## Run it

You need an `ANTHROPIC_API_KEY` in `.env` as well as your Kernel key. Each run uses Claude, which costs money on your Anthropic account.

It uses the mock payer portal in `site/mock-portal`. Kernel's browsers run in the cloud and can't reach your machine, so use a deployed copy of the site. From the root of the repo:

```bash
npx tsx building-blocks/computer-controls/run.ts https://your-site.vercel.app
```

The script prints each action as Claude takes it, then Claude's answer, then whether the answer matches the page. The video is saved to `replays/`. One run printed:

```
  screenshot {}
  left_click {"coordinate":[640,241]}
  type {"text":"billing@clinic.example"}
  left_click {"coordinate":[640,326]}
  type {"text":"{{password}}"}
  left_click {"coordinate":[640,391]}
  wait {"duration":2}
  screenshot {}

Both steps worked. Sign-in succeeded: the page now shows the Claims table under "Signed in as billing@clinic.example". The table has five claims, and three of them haven't been paid:

MCK-10432 — In review — Received 2026-11-10
MCK-10440 — Denied — Missing referral number
MCK-10452 — Pending information — Records requested 2026-11-30

The other two, MCK-10431 and MCK-10447, are marked Paid. The banner says this is a mock portal and the payer and claims are made up.

3 turns, 10298 tokens in, 5047 from cache, 440 out
checked: all 3 unpaid claims are in the answer
```

## How it works

1. Claude asks for an action by name, such as `left_click` at a point on the screen. [`toolset.ts`](toolset.ts) carries out each one with one of Kernel's **computer controls**. Anthropic's SDK runs the loop and sends the results back.
2. The screen is 1280x800 and the screenshots are the same size, so the point Claude picks is the point that gets clicked.
3. The **browser REPL** runs JavaScript next to the browser and remembers what it's given. The script defines a small `onPortal()` check there once, then calls it each time Claude wants to type.
4. At the end, the script reads the claims table from the page's HTML and compares it with Claude's answer.

## When to use it

A script that finds buttons in the page's HTML is faster, cheaper and more predictable, so start with one. Use computer controls when that doesn't work: the layout changed, the page is drawn on a canvas, or something has to be dragged.

## Before you use this for real

- Text on a page can try to give the model instructions. This script limits the damage in three ways: typing is refused once the browser leaves the portal, kiosk mode hides the address bar, and the run stops after 20 turns.
- Claude never sees the password. It types a placeholder, and `toolset.ts` swaps in the real one. The script itself still holds it. [Logins](../logins) shows how to keep it in a vault instead.
- Clicks aren't checked. If a click could buy or send something, have a person approve it first.
