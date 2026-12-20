# Apps

Runs a script on Kernel instead of on your machine. The script signs in to the mock payer portal, downloads the claims as a CSV and returns the file. The API key that starts it can't do much else.

**Features used:** [Apps](https://www.kernel.sh/docs/apps/develop.md), [File I/O](https://www.kernel.sh/docs/browsers/file-io.md), [API key permissions](https://www.kernel.sh/docs/info/api-key-permissions.md)

## Run it

It needs a deployed copy of the site, because Kernel's browsers can't reach your machine, and the `zip` command, which macOS and most Linux systems have. From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/apps/run.ts https://your-site.vercel.app
```

This deploys an app to your Kernel account and creates an API key that lasts an hour. It deletes both at the end. If you stop it partway, delete them in the Kernel dashboard.

```
app deployed in 18 s
the app downloaded /home/kernel/Downloads/claims.csv

claim,service_date,billed,status,note
MCK-10431,2026-11-03,240.00,Paid,Paid 2026-11-24
...

the same key, asked to look up an API key: refused (403)
key deleted
deployment deleted
```

## How it works

There are two files. `app/app.ts` runs on Kernel. `run.ts` runs on your machine.

1. **Deploy.** `run.ts` zips `app/` and sends it to Kernel, along with the portal login as environment variables and a list of what the app may do: open, use and delete browsers, and report its result.
2. **Make a limited key.** It can start the app and follow it. Kernel requires it to have every permission the app has, too.
3. **Start the app** and follow it until it finishes.
4. **Get the file.** A download lands on the browser's disk, not the app's. The app reads it from there before deleting the browser, then returns it.

## Before you use this for real

- The browser's files are gone once the browser is deleted. Read them first.
- If a limited key lists something it doesn't have permission to see, it gets an empty list, not an error. So an empty list of vaults doesn't mean there are none.
- The permissions here cover every browser in the Kernel project, not only the ones this app opens. Keep apps that shouldn't affect each other in separate projects.
- Without `async: true`, a run is cut off after 100 seconds.
- Returning the file works for a small CSV. Send large ones to your own storage.
