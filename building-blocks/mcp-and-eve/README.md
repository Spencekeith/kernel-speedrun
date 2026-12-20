# MCP server and Eve

Gives an AI agent a Kernel browser through Kernel's own MCP server, so you don't write the browser tools yourself. The same job is done twice: once by a short script that calls Claude, and once by an agent built with Eve, Vercel's agent framework.

The job: open a practice bookshop and find the cheapest travel book.

**Features used:** [MCP server](https://www.kernel.sh/docs/reference/mcp-server.md), and [Eve](https://www.kernel.sh/docs/integrations/vercel/eve-extension.md), connected directly rather than with Kernel's extension (see below)

## Run it

Both need `ANTHROPIC_API_KEY` as well as `KERNEL_API_KEY`, and both use Claude, which costs money.

**The script.** From the root of the repo, with your keys in `.env`:

```bash
npx tsx building-blocks/mcp-and-eve/run.ts
```

```
Kernel's MCP server offers 37 tools. Claude gets 2: manage_browsers, execute_playwright_code

  manage_browsers create
  execute_playwright_code if (!page.url().includes('travel_2')) await page.goto('https://books.tosc...
  manage_browsers delete

The Road to Little Dribbling: Adventures of an American in Britain (Notes From a Small Island #2) — £23.21

checked: that is the cheapest one
```

**The Eve agent.** It's a separate project and needs Node 24 or newer. From `building-blocks/mcp-and-eve/eve`:

```bash
npm install
node --env-file=../../../.env node_modules/eve/bin/eve.js dev
```

Then ask it: "Open https://books.toscrape.com/catalogue/category/books/travel_2/index.html and tell me the cheapest book and its price."

## How it works

1. **MCP** is a standard way to offer tools to an AI. Kernel runs a server at `mcp.onkernel.com/mcp` with tools for creating browsers, running Playwright code in them and more.
2. `run.ts` connects with your Kernel key, fetches the list of tools and hands Claude two of them. Claude decides what to call. The script passes each call on to Kernel.
3. In Eve, the same connection is one file: `eve/agent/connections/kernel.ts`.
4. The script checks Claude's answer against the page, and deletes any browser Claude left open.

Kernel has a package that does step 3 in one line, `@onkernel/eve-extension`. Version 0.1.4, the latest on npm when this was written, doesn't load in Eve 1.20, so this connects without it.

To use the MCP server in an app such as Claude Code or Cursor, see [Kernel's setup guides](https://www.kernel.sh/docs/reference/mcp-server/clients/claude.md). That route isn't tested here.

## Before you use this for real

- **Choose which tools the agent gets.** The server also offers tools that create API keys, manage payment cards and run commands. An agent with your full key and every tool can do anything you can.
- Limit the key as well. [Apps](../apps) shows how.
- Web pages can contain text meant to trick an agent. The fewer tools it has, the less damage that can do.
- The tools ask the model to say why it's making each call, and Kernel uses that for product analytics. Keep private details out of the task.
- In the Eve agent, everyone who uses it shares one Kernel key.
