# Kernel speedrun

Demos of what you can do with [Kernel](https://www.kernel.sh), cloud browsers for AI agents: thirteen building blocks, and two use cases built from them.

The map in `site/` shows how they connect: which Kernel features each building block uses, and which blocks each use case is built from.

A personal project built on Kernel's public SDK. Not affiliated with Kernel.

## Building blocks

Each one shows what one part of Kernel can do, in a short script you can read in a few minutes.

They're grouped the way Kernel's docs are.

| Section | Building block | Kernel features | Status |
|---|---|---|---|
| Configure | [Browsers](building-blocks/browsers) | Browsers, Playwright execution | Built |
| | [Site access](building-blocks/site-access) | Site access, Web Bot Auth | Built |
| | [Egress allowlists](building-blocks/egress-allowlists) | Egress allowlists | Built |
| | [Logins](building-blocks/logins) | Profiles, vaults, managed auth | Built |
| | [Payments](building-blocks/payments) | Payments | Built |
| Control | [Computer controls](building-blocks/computer-controls) | Computer controls, browser REPL | Built |
| | [WebMCP](building-blocks/webmcp) | WebMCP | Built |
| | [MCP server](building-blocks/mcp-server) | MCP server | Built |
| | [Apps](building-blocks/apps) | Apps, file I/O, process execution | Built |
| Scale | [Browser pools](building-blocks/browser-pools) | Browser pools | Built |
| Observe | [Live view and replays](building-blocks/live-view) | Live view, replays | Built |
| | [Telemetry and reports](building-blocks/telemetry) | Browser telemetry, agent reports | Built |
| Manage | [API keys](building-blocks/api-keys) | API keys, API key permissions | Built. Its workload identity federation example hasn't been run yet. |

## Use cases

Each one is a complete example for a specific kind of team.

| Use case | What it does | Status |
|---|---|---|
| [Signup triage](use-cases/signup-triage) | Researches each new signup's company from its website and drafts the first reply | Built |
| [Claim status checks](use-cases/claim-status) | Checks claim status on several payer portals at once, and says so when it can't be sure | Built |

Claim status runs against mock portals made for this repo and labeled as mocks. No real portals, credentials or patient data.

## Run a building block

You need Node 20 or later and a Kernel API key.

```bash
npm install
cp .env.example .env          # add your key
npx tsx building-blocks/browsers/run.ts
```

## Layout

- `building-blocks/<name>/`: one main script, `run.ts`, and a README
- `.github/workflows/`: the GitHub Actions job for the API keys block
- `lib/kernel.ts`: opens a browser, saves the recording and cleans up. Shared by the building blocks.
- `use-cases/<name>/`: a complete project with its own `package.json`, `.env.example` and README. Copy the folder anywhere and it still runs.
- `site/`: the map. `node site/dev.mjs` serves it at http://localhost:4173.
- `site/mock-portal/`: the mock payer portals that Logins and claim status sign in to. Their account and claims are made up.

Built with Claude Code. MIT licensed.
