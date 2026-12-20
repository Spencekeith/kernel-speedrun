# Apps

Runs a script on Kernel instead of on your machine. The script signs in to the mock payer portal, downloads the claims as a CSV, totals it on the browser's machine and returns both.

**Features used:** [Apps](https://www.kernel.sh/docs/apps/develop.md), [File I/O](https://www.kernel.sh/docs/browsers/file-io.md), [Process execution](https://www.kernel.sh/docs/browsers/process-execution.md)

## Run it

It needs a deployed copy of the site, because Kernel's browsers can't reach your machine, and the `zip` command, which macOS and most Linux systems have. From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/apps/run.ts https://your-site.vercel.app
```

This deploys an app to your Kernel account and deletes it at the end. If you stop it partway, delete the app in the Kernel dashboard.

```
app deployed in 18 s
the app downloaded /home/kernel/Downloads/claims.csv

claim,service_date,billed,status,note
MCK-10431,2026-11-03,240.00,Paid,Paid 2026-11-24
...

billed, by status:
In review: $1180.50
Denied: $95.00
Pending information: $675.25
Paid: $650.00

deployment deleted
```

## How it works

There are two files. `app/app.ts` runs on Kernel. `run.ts` runs on your machine.

1. **Deploy.** `run.ts` zips `app/` and sends it to Kernel, along with the portal login as environment variables and a list of what the app may do: open, use and delete browsers, and report its result.
2. **Start the app** and follow it until it finishes.
3. **Total the file where it landed.** A download lands on the browser's machine, not the app's. That machine runs ordinary Linux commands, so the app adds up the amounts there with `awk`. With a large file, you could send back only the totals.
4. **Get the file.** The app reads it from the browser's machine before deleting the browser, then returns it.

## Before you use this for real

- The browser's files are gone once the browser is deleted. Read them first.
- **Whoever starts an app needs every permission the app has.** This script uses your own key. [API keys](../api-keys) shows how to make a limited one.
- The app's permissions cover every browser in the Kernel project, not only the ones this app opens. Keep apps that shouldn't affect each other in separate projects.
- Without `async: true`, a run is cut off after 100 seconds.
- Returning the file works for a small CSV. Send large ones to your own storage.
