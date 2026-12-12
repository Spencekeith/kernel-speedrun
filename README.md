# kernel-gauntlet

A level-by-level walk through [Kernel](https://www.kernel.sh), cloud browser infrastructure for AI agents. Each level is a customer problem, the Kernel features that solve it, and when it's the wrong tool.

A personal project built on Kernel's public SDK. Not affiliated with Kernel. Logged-in levels run against mock portals built for this repo and labeled as mocks. No real portals, credentials or patient data.

## The map

| Level | Customer scenario | Status |
|---|---|---|
| [1-1 First session](levels/1-1-first-session) | A developer wants a working browser session in five minutes. | in progress |
| 5-1 What happened at 3 am | A run failed overnight and the customer wants to know why. | |
| 3-1 Stay logged in | The agent has to stay signed in to a portal across runs. | |
| 3-2 The security review | The customer's security team won't let a model see passwords. | |
| 4-1 Script or eyes | A growth team wants every signup's company researched. Lives in [kernel-triage](https://github.com/Spencekeith/kernel-triage). | |
| 5-2 The morning run | A revenue cycle team needs status checked across several payer portals every morning. | |
| 1-3 Runs without me | The customer wants it to run at 6 am with nobody's laptop open. | |
| 1-2 The morning rush | A customer needs 50 lookups at once every morning. | |
| 2-1 Getting in the door | The agent gets blocked or sees different content than a person does. | |
| 4-2 Tools, not clicks | A developer wants to drive Kernel from their own AI client. | |

Listed in build order.

## Run a level

Node 20 or later and a Kernel API key.

```bash
npm install
cp .env.example .env          # add your key
npx tsx levels/1-1-first-session/run.ts
```

## Layout

- `levels/<level>/run.ts`: the one script that clears the level
- `levels/<level>/README.md`: the scenario, how it works, when it's the wrong tool
- `levels/<level>/notes.md`: cost and limits observed, with the date checked
- `lib/kernel.ts`: the shared client, one browser session, and its recording
- `mocks/`: mock portals for the logged-in levels
- `site/`: the hosted map
- `replays/`: recordings, not committed

Built with Claude Code. MIT licensed.
