# Egress allowlists

Limits which sites a browser can reach. If a page tricks an agent into sending data somewhere else, the request is refused.

**Features used:** [Egress allowlists](https://www.kernel.sh/docs/browsers/egress-allowlists.md)

## Run it

It needs a deployed copy of the site, because Kernel's browsers can't reach your machine. From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/egress-allowlists/run.ts https://your-site.vercel.app
```

The script plays the tricked agent. It makes the same attempts in two browsers, one with no limits and one that can only reach the mock portal. The data it sends to example.com is a made-up claim number.

```
                       no allowlist  portal only
open the portal        reached       reached
page sends data out    reached       refused (403)
browser opens a link   reached       refused (403)
script sends data out  reached       reached
```

## How it works

1. **Create the browser with a list of sites.** The list applies from the first request. Kernel's proxy answers anything else with a 403 and a page saying the site isn't on the list.
2. **Try to get data out through the page,** first from a script inside it, then by opening a link. Both are refused.
3. **Try from a script running beside the browser.** This one gets through, because it doesn't use the browser's connection.

## Before you use this for real

- **Don't let the agent write its own scripts.** The last row is a script sent through Playwright execution, which runs on the browser's machine. The allowlist covers the browser, not that machine. If an agent can write code that runs there, the allowlist won't contain it. Give it fixed tools instead, such as clicking and typing.
- **Keep your Kernel API key away from the agent.** Anyone with the key can remove the list.
- **Set the list when you create the browser.** You can change it later, but you can't add one to a browser that started without it.
- **List everything the site needs,** including other addresses it loads from, such as a CAPTCHA provider.
- `*.vercel.app` and similar shared addresses aren't accepted. Name the exact site.
- It doesn't stop data being sent to a site that is on the list.

[Claim status checks](../../use-cases/claim-status) uses this: each browser can only reach the portal it's signed in to.
