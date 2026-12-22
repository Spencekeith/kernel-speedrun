# Kernel speedrun

Demos of what you can do with Kernel, built on its public SDK: small building blocks, and use cases made from them. A map in `site/` ties them together. The readers are developers deciding whether Kernel fits their problem.

## Kernel references
- Site: https://www.kernel.sh
- Docs: https://www.kernel.sh/docs
- Docs index for AI tools: https://www.kernel.sh/docs/llms.txt (add `.md` to any docs page for plain text)
- Pricing and free plan: https://www.kernel.sh/docs/info/pricing.md
- Limits: https://www.kernel.sh/docs/browsers/concurrency-and-limits.md
- Dashboard: https://dashboard.onkernel.com

## Layout
- `building-blocks/<name>/`: `run.ts` plus a README. Each shows what one part of Kernel can do. They share the root install, the root `.env` and `lib/kernel.ts`.
- `.github/workflows/workload-identity.yml`: the GitHub Actions job for `building-blocks/api-keys/workload-identity.ts`. Skipped until the repository variable `KERNEL_FEDERATION_RULE_ID` is set.
- `lib/kernel.ts`: opening, recording and closing a browser. Keep it small. The Kernel calls a block is about belong in its own `run.ts`, where a reader can see them.
- `use-cases/<name>/`: standalone npm workspaces. Each solves a whole problem for one kind of customer. They never import from `lib/` or `building-blocks/`.
- `site/index.html`: the map. All of its content is in the data block at the top of the script.
- `site/mock-portal/` and `site/api/`: three mock payer portals: one that works, one that's been redesigned (`b/`) and one that asks for a code (`c/`). Their made-up account and claims are in `site/api/_claims.js`. Kernel's browsers can only reach the deployed copy.

## Commands
- `npm install` at the root installs everything
- `npx tsx building-blocks/<name>/run.ts` runs a building block
- `npm run typecheck` checks `lib/` and `building-blocks/`
- `npx tsc -p use-cases/<name>` checks a use case
- `node site/dev.mjs` serves the map at http://localhost:4173
- `node site/capture.mjs <name> [arguments]` runs a building block and saves what it printed, and when, to `site/runs/`. The map replays those runs. Run `make-snippets.mjs` after it
- `node site/make-snippets.mjs` copies the code and output shown on the map from the building blocks and use cases. Run it after changing one

## Adding a building block
1. Create `building-blocks/<name>/run.ts` and a README with: one line on what it does, features used (linked to Kernel's docs), how to run it, how it works.
2. Run it against Kernel before calling it built.
3. Mark it built in two places: the table in `README.md` and the data in `site/index.html`.

## Rules
- "Demo" means the whole project. The two groups are "building blocks" and "use cases".
- Name building blocks with Kernel's own terms for the features, as in its docs, and put each under one of the docs' sections: Configure, Control, Scale, Observe, Manage. Use cases are named for the customer's problem.
- Check Kernel's docs (https://www.kernel.sh/docs) before using a feature. Don't write SDK calls from memory.
- Stay within Kernel's free plan. That rules out custom proxies and audit log search. Always delete browsers when a script ends.
- Claim status uses mock portals only, labeled as mocks. No real portals, credentials or patient data.
- Nothing is called built, tested or supported unless it is. Planned work is marked as planned.
- Write plainly: say what a thing does. No slogans, hype or made-up numbers.
- Never commit `.env` or real signup lists. Recordings stay out too, except the trimmed clips in `site/media/`.
