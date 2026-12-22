# Signup qualification

Part of [Kernel speedrun](../../README.md). This folder is a complete project on its own.

Signup qualification for self-serve products. When someone signs up with a work email, this reads their company's public website in a [Kernel](https://www.kernel.sh) cloud browser, works out what kind of customer they are, and drafts the first reply.

You describe your product and your best customers in one text file, `rubric.md`. The repo ships with a rubric written for Kernel itself as the example.

A personal project built on Kernel's public SDK. Not affiliated with Kernel.

## What it does

1. **Sorts the email.** Personal addresses (Gmail and similar) go to self-serve with no research. The tool never looks up the person.
2. **Reads the company site.** Homepage first, then a handful of other pages and up to two engineering job posts. Either a script follows the usual links (product, customers, docs, careers), or the model chooses which pages to open. If a site returns nothing, it retries once with Kernel's stealth mode and records that it was needed.
3. **Pulls quotes.** It searches the pages for the phrases listed in your rubric and keeps the sentence around each match.
4. **Sorts by fit.** A model reads the pages against your rubric and returns the customer type, a tier, what to lead with and a draft reply.
5. **Looks closer when it's unsure.** Optionally, a computer-use agent browses the site from screenshots, with mouse and keyboard, for accounts the first read couldn't settle. Then the account is assessed again.
6. **Writes a report.** A web page with a table of accounts grouped by tier. Each row opens to show the evidence and the draft.

## Quick start

You need Node 20 or later, a Kernel API key ([dashboard.onkernel.com](https://dashboard.onkernel.com)) and an Anthropic API key ([console.anthropic.com](https://console.anthropic.com)).

```bash
git clone https://github.com/Spencekeith/kernel-speedrun.git
cd kernel-speedrun/use-cases/signup-qualification
npm install
cp .env.example .env          # paste both keys into .env
npm run triage -- --limit 3   # try three first
open out/report.html
```

`signups.csv` is sample input. It lists real company domains as stand-ins. They are not anyone's real signups. Replace it with your own file: a CSV whose first column is an email or a domain.

## Make it yours: rubric.md

`rubric.md` is the only file you need to edit. The whole file is given to the model, so write it the way you would brief a new sales hire. Keep the section headings as they are.

| Section | What goes in it |
|---|---|
| Product | `Name:` and a short description of what you sell |
| What makes a signup valuable | The questions that separate a great customer from a poor one |
| Customer types | One `### Name` per type, with what to lead with. These names appear in the report. |
| Not a fit | Who should be left alone |
| Tiers | `### A`, `### B`, `### C`, each with what it takes to get that tier. Add a label of your own with `### A: Call today`. |
| Reply | Who the draft is from, how long, and the voice |
| Settings | How the tool reads each site. See below. |
| Signals to look for | Optional. A label, then phrases to search for. |
| Signals that count against | Optional. Same format. |

To keep several rubrics, pass one by name: `npm run triage -- --rubric my-rubric.md`.

After editing, run `npm run check`. It prints what the tool understood from the file and warns about likely mistakes, such as a renamed heading.

### Settings

These live in the `## Settings` section of the rubric, one per line.

| Setting | Values | What it does |
|---|---|---|
| Page picking | `script`, `model` | `script` follows links named product, customers, docs and careers, which suits most software companies. `model` shows the model the homepage and its links and lets it choose. One more model call per company. |
| Pages per company | 1 to 15 | The most pages to read, counting the homepage |
| Job posts per company | 0 to 5 | How many job posts to open from the careers page |
| Job titles to open | words, or `any` | Only job posts whose title contains one of these words are opened |
| Text per page | 500 to 15000 | How many characters of each page the model reads |
| Page wait seconds | 0 to 15 | How long to let a page load before reading it |
| Stealth | `when blocked`, `always`, `never` | When to use Kernel's stealth mode |
| Deep dive | `off`, `low confidence`, `all` | When to send the computer-use agent |
| Deep dive steps | 3 to 60 | The most actions the agent may take on one site |

### The deep dive

The first read is usually a fixed script, which is fast and cheap. The deep dive uses an agent. A computer-use model gets screenshots of a Kernel browser and works the mouse and keyboard through Kernel's computer controls. It is told what is still unclear and goes looking for pages that settle it.

Every page the agent lands on is also read as text, so anything it finds is quoted and checked like the rest of the evidence. The account is then assessed again, and the report says whether the result changed.

It is slower and costs more than the script, so the example rubric only uses it for accounts the model marked low confidence. The agent is told to stay on the company's site and job board and never to sign in, fill in forms or submit anything. It needs a model that supports Anthropic's computer use tool.

## Options

- `--limit 3`: only the first three rows
- `--concurrency 3`: how many browsers run at once
- `--watch`: prints each browser's live view link so you can watch it work
- `--replay`: records each session, including the agent's, and saves the videos to `out/replays/`
- `--rubric path`: use a different rubric file
- `MODEL=` in `.env`: which Anthropic model to use

## Output

A run of the sample file with `--replay` printed this. Lines appear as each company finishes, so they are out of order.

```
Rubric: Kernel. Page picking: script. Deep dive: low confidence. Up to 6 pages per company.
[1/15] dev@kay.ai: tier A, Portal agent, 3 pages, 3 quotes
[3/15] dev@silnahealth.com: tier B, Portal agent, 3 pages, 2 quotes
[2/15] dev@furtherai.com: tier A, Portal agent, 5 pages, 3 quotes
[5/15] dev@lovable.dev: tier B, Volume platform, 6 pages, 2 quotes, deep dive 1 actions (1 quote the model cited did not match the page text and was dropped.)
[7/15] dev@momentic.ai: tier A, Volume platform, 5 pages, 4 quotes
[6/15] dev@replit.com: tier B, Volume platform, 9 pages, 4 quotes, deep dive 17 actions (B, Unknown, low confidence -> B, Volume platform, medium confidence)
[8/15] dev@clay.com: tier B, Volume platform, 4 pages, 3 quotes
[4/15] dev@tennr.com: tier B, Portal agent, 9 pages, 4 quotes, deep dive 20 actions (B, Portal agent, low confidence -> B, Portal agent, medium confidence)
[9/15] dev@tryprofound.com: tier A, Volume platform, 6 pages, 3 quotes
[11/15] dev@brex.com: tier C, Unknown, 7 pages, 6 quotes, deep dive 21 actions
[10/15] dev@ramp.com: tier A, Portal agent, 7 pages, 4 quotes, deep dive 19 actions (C, Unknown, low confidence -> A, Portal agent, medium confidence)
[12/15] dev@hebbia.com: tier C, Unknown, 8 pages, 2 quotes, deep dive 20 actions
[15/15] someone@gmail.com: tier C, Unknown, 0 pages, 0 quotes (Personal email. Leave on self-serve, ask "What are you building?" at signup, and watch first-week usage.)
[13/15] dev@linear.app: tier C, Not a fit, 5 pages, 0 quotes
[14/15] dev@mailchimp.com: tier C, Not a fit, 5 pages, 3 quotes

Wrote out/report.html, out/triage.csv and out/triage.md, plus recordings in out/replays. A: 5, B: 5, C: 5.
```

Everything lands in `out/`:

- `report.html`: the table of accounts by tier. Click a row for the evidence and the draft reply.
- `triage.csv`: one row per signup, for a spreadsheet or a CRM import
- `triage.md`: the same report as plain text
- `pages/`: the raw text the tool read from each site
- `results.json`: the saved results. `npm run report` rebuilds `report.html` from it without reading the sites again.

## How it checks the model's work

- **Quotes are checked.** The model has to return the sentences it relied on. Each one is matched word for word against the page text, and any that don't match are dropped and counted in a note on that account.
- **No A without a quote.** If the model gives a top tier and no supporting quote is found on the page, the account is held at B.
- **Tiers are a priority order.** Every company gets a draft reply, except ones classed as not a fit.
- **It says when it doesn't know.** Thin evidence gets "Unknown" or a lower tier with low confidence.
- **It doesn't send anything.** It only writes drafts.
- **The agent's notes can't be quoted.** Only text from pages it opened can.

## Limits

- It reads public pages only. For a real signup, the strongest signal is what they do in the product in their first days, and this tool can't see that.
- Works with Anthropic models only for now.
- Without an Anthropic key it still runs, but tiers come from keyword matches alone, it never gives an A, and no replies are drafted.
- Each signup uses one short Kernel browser session and one model call. Check both dashboards after a small run to see what a larger one will cost.

## Layout

- `rubric.md`: your product, customer types, tiers and signals
- `src/collect.ts`: the first read, sent to Kernel's Playwright execution API so it runs next to the browser
- `src/pick.ts`: the model choosing which pages to open
- `src/agent.ts`: the deep dive, a computer-use loop on Kernel's computer controls
- `src/llm.ts`: the shared "ask the model for JSON" call
- `src/rubric.ts`: reads `rubric.md`
- `src/evidence.ts`: the phrase search
- `src/assess.ts`: the model call and the checks on its answer
- `src/triage.ts`: `triageSignup(email)`, the one function a signup webhook would call
- `src/report.ts`: the web report
- `src/index.ts`: runs a list and writes the output

Built with Claude Code. MIT licensed.
