# API keys

Makes an API key that can only use browsers, then tries a few other things with it.

**Features used:** [API keys](https://www.kernel.sh/docs/info/api-keys.md) and [API key permissions](https://www.kernel.sh/docs/info/api-key-permissions.md)

## Run it

From the root of the repo, with `KERNEL_API_KEY` in `.env`:

```bash
npx tsx building-blocks/api-keys/run.ts
```

This creates a key in your Kernel account and deletes it at the end. If you stop the script partway, the key stops working after an hour.

## How it works

1. **Make the key.** Its policy lists three things it may do: create, use and delete browsers. Kernel refuses anything that isn't on the list. The key belongs to one project and expires in an hour.
2. **Use it for its job.** The limited key opens a browser, loads a page and deletes the browser.
3. **Ask for something else.** The script looks up an API key with it, then lists the API keys.
4. **Delete the key and use it again.**

Kernel shows a new key once, when you create it. The script keeps it in memory and never prints it.

## Before you use this for real

- **An empty list doesn't mean there's nothing there.** If a limited key lists something it has no right to see, it gets a list with those things left out, not an error.
- **The policy covers every browser in the project,** not only the ones this key opened. Use separate projects to keep customers or teams apart.
- **Starting an app takes more than you'd expect.** A key that starts an [app](../apps) also needs every permission the app has.
- **For servers and CI, look at [workload identity](https://www.kernel.sh/docs/info/workload-identity/overview.md) first.** Kernel recommends it over API keys there, because there's no key to store. That isn't tested here.
