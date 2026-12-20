# Claim status checks

Part of [Kernel speedrun](../../README.md). This folder is a complete project on its own.

Clinics send claims to insurers (payers), then have to check each payer's website to see whether they were paid. This signs in to several payer portals at once using [Kernel](https://www.kernel.sh) browsers, looks up the clinic's claims, and puts the results in one table.

If it can't be sure about a claim, it says "not checked" and why. A wrong status is worse than a missing one, because nobody goes back to look.

It runs against three mock portals made for this repo. The payers, the account and the claims are made up. No real portals, credentials or patient data.

A personal project built on Kernel's public SDK. Not affiliated with Kernel.

## The three portals

| Portal | What happens | What this does |
|---|---|---|
| Mock payer A | The page is what the script was written for | The script reads the claims. No model is used. |
| Mock payer B | The claims page has been redesigned, and last month's status now sits where the current one was | The script notices and stops. Claude matches the new columns, and code reads and checks every row. |
| Mock payer C | After the password, it asks for a code from someone's phone | Its claims are reported as not checked, with the reason. |

## Run it

You need Node 20 or later, a [Kernel API key](https://dashboard.onkernel.com), an [Anthropic API key](https://console.anthropic.com), and the `site/` folder deployed somewhere public, because Kernel's browsers can't reach localhost.

```bash
npm install
cp .env.example .env          # add your keys
npm run claims -- https://your-site.vercel.app
```

The first run prints a link to a form hosted by Kernel, where you enter the mock portal's login. The account is in `site/api/_claims.js`. If you've already run the Logins building block, the login is in the vault and it's reused.

```
payer         claim      status               how
Mock payer A  MCK-10431  Paid                 script
Mock payer A  MCK-10432  In review            script
Mock payer A  MCK-10440  Denied               script
Mock payer A  MCK-10447  Paid                 script
Mock payer A  MCK-10452  Pending information  script
Mock payer B  MCB-20118  Paid                 new layout, matched by Claude
Mock payer B  MCB-20125  Denied               new layout, matched by Claude
Mock payer B  MCB-20131  In review            new layout, matched by Claude
Mock payer B  MCB-20139  Paid                 new layout, matched by Claude
Mock payer B  MCB-20144  not checked          the portal says "Closed", which isn't a status we know
Mock payer C  MCC-30207  not checked          the portal wants a code from someone's phone. Sign in by hand to check these
Mock payer C  MCC-30219  not checked          the portal wants a code from someone's phone. Sign in by hand to check these
Mock payer C  MCC-30222  not checked          the portal wants a code from someone's phone. Sign in by hand to check these

9 of 13 claims checked in 16 s.
```

`out/report.html` has the same results with a recording of each portal, and `out/claims.csv` is for a spreadsheet.

## How it works

1. **Sign in.** Kernel fills the login into the page from a vault, so this code and the model never see the password. Each browser can only reach the portal it's signed in to.
2. **Check the page.** The script compares the table's headings with the ones it was written for. If any differ, it doesn't read the table.
3. **If the page changed, ask which column is which.** Claude gets the headings and three sample rows, and names the columns for the claim number, date, amount and status. It can also say it isn't sure. It never reports a status itself, so nothing written on the page can make it say a claim was paid.
4. **Check every row.** Code reads the table. A status is only reported if the claim appears once, its date and billed amount match the clinic's own list in `claims.csv`, and the status is one we know.
5. **Flag the change.** The report shows the columns Claude matched, for a person to confirm and add to `src/payers.ts`. After that the script reads the page without a model again.

Claude is called once per changed portal, however many claims it has.

## Results

`known-answers.csv` has the right answer for every claim. Measured on December 19, 2026:

| Test | Result |
|---|---|
| All three portals, five rounds (`npm run measure`) | 45 statuses right, 0 wrong. The other 20 were correctly left for a person. |
| The old script on the redesigned portal, with no checks | 4 of 5 statuses wrong, and no error |
| Claude matching columns on six made-up redesigns, five tries each (`npm run measure:layouts`) | 0 wrong in 30. In 4 of them it left the claims for a person when there was a right answer. |
| No Anthropic key | 0 wrong. Every claim on the redesigned portal comes back as not checked. |

These are small tests on pages made for this project. They don't say how often it would be right on real portals.

`npm test` checks the rules in `src/verify.ts` with tables made to break them. It needs no keys.

## Limits

- If Claude picks the wrong status column and that column holds real statuses, the row checks won't catch it. That's what `measure:layouts` tests, and why a person confirms each new layout.
- Only HTML tables with headings are read. A portal that shows claims some other way comes back as not checked.
- A redesigned login page isn't handled. Its claims come back as not checked.
- It doesn't go to a second page of results. A claim listed there comes back as "not on the portal".
- It runs when you run it. There's no schedule, and nothing is sent to anyone.
- When a page has changed, three rows of it go to Anthropic. With real patients, that and Kernel's recordings would need agreements covering patient data. Kernel [signs these on its Enterprise plan](https://www.kernel.sh/docs/info/hipaa).
- If a payer offers an API or a clearinghouse feed, use that instead.

## Kernel features used

- [Vaults](https://www.kernel.sh/docs/vaults/overview): the portal login
- [Egress allowlists](https://www.kernel.sh/docs/browsers/egress-allowlists): the only site each browser can reach
- [Playwright execution](https://www.kernel.sh/docs/browsers/playwright-execution): the script that reads each portal
- [Replays](https://www.kernel.sh/docs/browsers/replays): a recording of each portal

## Layout

- `claims.csv`: the clinic's list of claims to check
- `src/payers.ts`: what each portal's page should look like, and the statuses we know
- `src/portal.ts`: everything that touches a browser
- `src/relayout.ts`: asking Claude which column is which
- `src/verify.ts`: the checks on every row
- `src/run.ts`: runs the portals side by side. One failing doesn't stop the others.
- `src/index.ts`, `src/report.ts`: the command and its report
- `src/measure.ts`, `src/measure-layouts.ts`, `src/verify.test.ts`: the tests

Built with Claude Code. MIT licensed.
