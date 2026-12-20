# Site access

Shows what a site can tell about your browser, and the two ways to deal with it: blend in with ordinary visitors, or say who you are in a way the site can check.

**Features used:** [Site access](https://www.kernel.sh/docs/browsers/bot-detection/overview.md), [challenge handling and Kernel's managed proxy](https://www.kernel.sh/docs/browsers/bot-detection/challenge-handling.md), [Web Bot Auth](https://www.kernel.sh/docs/browsers/bot-detection/web-bot-auth.md), and [telemetry](https://www.kernel.sh/docs/browsers/telemetry/categories.md) to see how a challenge ended

## Run it

You need `KERNEL_API_KEY` in `.env`, and the [Kernel CLI](https://www.kernel.sh/docs/reference/cli.md) for a one-time setup. This builds a browser extension that signs requests with a public test key, and adds it to your Kernel account:

```bash
kernel extensions build-web-bot-auth --to ./out/web-bot-auth --upload web-bot-auth
```

The free plan stores one extension. To remove it later, run `kernel extensions delete web-bot-auth`.

From the root of the repo, see where the browser connects from and whether its requests are signed. `<site>` is where you deployed `site/`:

```bash
npx tsx building-blocks/site-access/run.ts <site>
```

```
where the site sees the browser connecting from
  no proxy:         152.236.x.x, owned by LATITUDE-SH - Latitude.sh, US
  Kernel's proxy:   204.242.x.x, owned by RCN-AS - RCN, US

what Cloudflare's test page says about the request
  ordinary browser: Your browser does not support HTTP Message Signatures
  signed requests:  You successfully authenticated as owning the test public key
```

Latitude.sh is a hosting company. RCN is an internet provider for homes.

Let Kernel solve a CAPTCHA on Google's public demo page:

```bash
npx tsx building-blocks/site-access/run.ts --challenge
```

```
captcha_solve_result: success after 1.1 s
captcha_solve_result: success after 1.2 s
the site says: Verification Success... Hooray!
```

The first two lines are Kernel's solver reporting in telemetry. The last is the page's reply after the script submits the form.

## How it works

**Blending in**

1. **The proxy.** Two browsers open a page on our own site that repeats back the address it saw. The script looks up who owns each address. An address at a hosting company is a common sign of a bot.
2. **The challenge.** With challenge handling on, Kernel works on the CAPTCHA by itself. The script waits for an answer, submits the form and reads what the site says. Telemetry shows how the solve ended and how long it took.

**Saying who you are**

3. **The signature.** The extension signs every request the browser sends. A site that supports Web Bot Auth can check the signature against a public key and decide what to allow. Here Cloudflare's test page does the checking.

## Before you use this for real

- **The test key proves nothing about you.** It's public, so anyone can sign with it. For a real identity, use your own key and publish the public half, or ask for Kernel's, which needs the Start-Up plan or higher and their approval.
- **Signing doesn't guarantee you get in.** The site still decides. It helps only on sites that check signatures and choose to accept yours.
- **The site can still reject a solved CAPTCHA.** "Solved" only means there's an answer. Check that the next page is the one you expected.
- **Kernel's proxy address can change between sessions.** It stays the same within one. To keep one address, for example for logins, you need an ISP proxy of your own, which needs a paid plan.
- **You're responsible for the site's terms.** Kernel's [acceptable use policy](https://www.kernel.sh/docs/acceptable-use.md) says so.

## Not built

[Config registry](https://www.kernel.sh/docs/config-registry.md) suggests browser and proxy settings that have worked for a site. It needs a paid plan, and this project stays on the free one.
