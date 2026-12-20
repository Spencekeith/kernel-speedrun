# Telemetry and reports

Two runs check the same portal, and one has an old password. The script only sees a timeout. Telemetry shows that the portal refused the sign-in. Each run also saves a report of how it went.

**Features used:** [Browser telemetry](https://www.kernel.sh/docs/browsers/telemetry/overview.md), [Agent reports](https://www.kernel.sh/docs/agent-reports/overview.md)

## Run it

It uses the mock payer portal in `site/mock-portal`. Kernel's browsers run in the cloud and can't reach your machine, so use a deployed copy of the site. From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/telemetry/run.ts https://your-site.vercel.app
npx tsx building-blocks/telemetry/run.ts --history
```

The failed run prints this:

```
old password: failed
  what the script knew: locator.waitFor: Timeout 8000ms exceeded.
  what telemetry shows:
    /mock-portal
    /mock-portal?error=1
```

`--history` counts the results of every run in the last 30 days. New reports take about 75 minutes to show up there. After one run of the script above:

```
runs in the last 30 days, by result (new reports take about 75 minutes to show up)
  failed: 1
  succeeded: 1
```

## How it works

1. **Telemetry** is turned on when the browser is created, for the kinds of events you choose. This script records page visits, and crashes or running out of memory.
2. The events outlive the browser. The script reads them after the browser is deleted, and Kernel keeps them for 30 days.
3. Each run starts a **task**, which is the goal, and ends with a **report** saying whether it was met and what the evidence is.
4. Tasks carry labels, so one query can count results across many runs.

## Before you use this for real

- Telemetry can record secrets. The `network` kind includes the contents of forms, so a sign-in recorded with it contains the password. This script leaves it off. [Kernel's list](https://www.kernel.sh/docs/browsers/telemetry/categories.md#data-sensitivity) says what each kind can contain.
- A report is what your code says happened. Kernel doesn't check it, so include evidence.
- Reports can't be edited or deleted. Keep personal data out of them.
- A run that crashes before it reports is missing from the count, not counted as failed.
