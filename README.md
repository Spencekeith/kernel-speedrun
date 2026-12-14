# kernel-gauntlet

A walk through [Kernel](https://www.kernel.sh), cloud browser infrastructure for AI agents, in two parts:

- **The toolbox:** each Kernel feature from the docs, built into a small working example.
- **Use cases:** real customer problems for three kinds of customer, each built from the toolbox features it needs.

The map in `site/` ties them together: click a feature to see where it's used, or a use case to see which features it needs.

A personal project built on Kernel's public SDK. Not affiliated with Kernel. Logged-in use cases run against mock portals built for this repo and labeled as mocks. No real portals, credentials or patient data.

## The toolbox

In the order of Kernel's docs.

| Feature | Folder |
|---|---|
| Browsers, Playwright execution | [toolbox/browsers](toolbox/browsers) |
| Site access, Web Bot Auth, Proxies, Config registry | |
| Profiles, Vaults, Managed auth, Payments | |
| Computer controls, WebMCP, Browser REPL, File I/O, Apps | |
| Browser pools | |
| Live view, Replays, Telemetry, Agent reports | |
| Audit logs, API key scopes | |
| MCP server, Eve extension | |

## Use cases

| Customer | Use cases |
|---|---|
| RCM: revenue cycle teams and payer portals | Claim status checks, eligibility checks, remittance downloads, prior authorization, denial appeals |
| PLG GTM: growth teams at software companies | Signup triage ([use-cases/plg/signup-triage](use-cases/plg/signup-triage)), competitor pricing watch, signup flow QA, competitor changelog digest |
| Agentic commerce: teams building shopping agents | Find and buy one item, reorder supplies, buy when the price drops, a store built for agents, what did it buy |

## Run something

Node 20 or later and a Kernel API key.

```bash
npm install
cp .env.example .env          # add your key
npx tsx toolbox/browsers/run.ts
```

## Layout

- `toolbox/<feature>/`: `run.ts`, plus a README with what it is, how it works and when I'd skip it
- `use-cases/<customer>/<use case>/`: a complete project for each use case, with its own `package.json`, `.env.example`, README and any mocks it needs. Copy the folder anywhere and it still runs. `npm install` at the root installs them all.
- `lib/kernel.ts`: the shared client, one browser session, and its recording (toolbox only; use cases don't import it)
- `site/`: the map
- `replays/`: recordings, not committed

Built with Claude Code. MIT licensed.
