// Made by make-snippets.mjs from the building blocks and use cases. Don't edit it here.
const SNIPPETS = {
  "browsers": [
    {
      "name": "next to the browser",
      "code": "const res = await kernel.browsers.playwright.execute(browser.session_id, {\n  code: `\n    await page.goto(${JSON.stringify(url)}, { waitUntil: 'domcontentloaded' });\n    return { title: await page.title(), url: page.url() };\n  `,\n  timeout_sec: 60,\n});",
      "run": "run.ts",
      "output": "browser ... ready in 391 ms (headful)\n[playwright next to the browser] Example Domain (https://example.com/) in 992 ms",
      "replay": {
        "command": "run.ts",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          750,
          1742
        ]
      }
    },
    {
      "name": "over CDP",
      "code": "const remote = await chromium.connectOverCDP(browser.cdp_ws_url);\nconst context = remote.contexts()[0] ?? (await remote.newContext());\nconst page = context.pages()[0] ?? (await context.newPage());\nawait page.goto(url, { waitUntil: 'domcontentloaded' });",
      "run": "run.ts --cdp",
      "output": "browser ... ready in 335 ms (headful)\n[cdp from this machine] Example Domain (https://example.com/) in 665 ms",
      "replay": {
        "command": "run.ts --cdp",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          682,
          1347
        ]
      }
    },
    {
      "name": "headless",
      "code": "const browser = await kernel.browsers.create({\n  headless: opts.headless ?? false,\n  start_replay: opts.replay ?? false,\n  timeout_seconds: opts.timeoutSeconds ?? 300,\n  tags: { app: 'kernel-speedrun', block: opts.block },\n  ...opts.create,\n});",
      "run": "run.ts --headless",
      "output": "browser ... ready in 361 ms (headless)\n[playwright next to the browser] Example Domain (https://example.com/) in 887 ms",
      "replay": {
        "command": "run.ts --headless",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          712,
          1599
        ]
      }
    },
    {
      "name": "record a replay",
      "code": "const browser = await kernel.browsers.create({\n  headless: opts.headless ?? false,\n  start_replay: opts.replay ?? false,\n  timeout_seconds: opts.timeoutSeconds ?? 300,\n  tags: { app: 'kernel-speedrun', block: opts.block },\n  ...opts.create,\n});\n\nawait kernel.browsers.replays.stop(replayId, { id_or_name: browser.session_id });\nconst video = await kernel.browsers.replays.download(replayId, { id_or_name: browser.session_id });",
      "run": "run.ts --replay",
      "output": "browser ... ready in 812 ms (headful)\n[playwright next to the browser] Example Domain (https://example.com/) in 797 ms\nreplay: replays/browsers-2026-12-22T16-13-45-841Z.mp4",
      "replay": {
        "command": "run.ts --replay",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          1162,
          1959,
          3395
        ]
      }
    }
  ],
  "site-access": [
    {
      "name": "proxy and signed requests",
      "code": "// `auto` means Kernel's managed proxy, but only while challenge handling is on. Otherwise it means no proxy.\nwithBrowser(kernel, { block: 'site-access', create: { challenge_handling: { enabled: true }, proxy: { mode: 'auto' } } },\n\nwithBrowser(kernel, { block: 'site-access', create: { extensions: [{ name: EXTENSION }] } },",
      "run": "run.ts <site>",
      "output": "browser ... ready in 368 ms (headful)\nbrowser ... ready in 402 ms (headful)\nbrowser ... ready in 1963 ms (headful)\n\nwhere the site sees the browser connecting from\n  no proxy:         216.246.x.x, owned by SERVERCENTRAL - DEFT.COM, US\n  Kernel's proxy:   89.185.x.x, owned by ASN-CXA-ALL-CCI-22773-RDC - Cox Communications, LLC, US\n\nwhat Cloudflare's test page says about the request\n  ordinary browser: Your browser does not support HTTP Message Signatures\n  signed requests:  You successfully authenticated as owning the test public key",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          588,
          622,
          2184,
          3062,
          3062,
          3062,
          3062,
          3062,
          3062,
          3062,
          3062
        ]
      }
    },
    {
      "name": "solve a CAPTCHA",
      "code": "create: {\n  challenge_handling: { enabled: true },\n  proxy: { mode: 'auto' },\n  telemetry: { browser: { captcha: { enabled: true } } }, // reports what the solver did\n},\n\n// Nothing here touches the CAPTCHA. Kernel's solver works on its own, so the script only waits for the answer.\nconst deadline = Date.now() + CAPTCHA_WAIT * 1000;\nlet solved = false;\nwhile (!solved && Date.now() < deadline) {\n  await new Promise((r) => setTimeout(r, 2000));\n  solved = Boolean(await run(id, `return page.locator('#g-recaptcha-response').inputValue()`));\n}\n\nconst reply = await run(id, `\n  await page.click('#recaptcha-demo-submit');\n  await page.waitForLoadState();\n  return page.innerText('body');\n`) as string;",
      "run": "run.ts --challenge",
      "output": "browser ... ready in 582 ms (headful)\ncaptcha_solve_result: success after 1.1 s\ncaptcha_solve_result: success after 1.1 s\ncaptcha_solve_result: success after 1.1 s\ncaptcha_solve_result: success after 1.1 s\ncaptcha_solve_result: success after 1.2 s\ncaptcha_solve_result: success after 1.2 s\ncaptcha_solve_result: success after 1.2 s\nthe site says: Verification Success... Hooray!",
      "replay": {
        "command": "run.ts --challenge",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          794,
          29270,
          29270,
          29270,
          29270,
          29270,
          29270,
          29270,
          29459
        ]
      }
    }
  ],
  "egress-allowlists": [
    {
      "name": "run.ts",
      "code": "create: allowedHosts && { network: { allowed_hosts: allowedHosts } },\n\nresults['page sends data out'] = await run(`\n  const response = page.waitForResponse((r) => r.url().startsWith('https://example.com/'), { timeout: 10000 });\n  await page.evaluate((url) => fetch(url, { mode: 'no-cors' }).catch(() => {}), ${JSON.stringify(ELSEWHERE)});\n  return describe(await response);\n`);\n\nresults['script sends data out'] = await run(`return describe(await fetch(${JSON.stringify(ELSEWHERE)}));`);",
      "output": "browser ... ready in 427 ms (headless)\nbrowser ... ready in 533 ms (headless)\n┌───────────────────────┬──────────────┬─────────────────┐\n│ (index)               │ no allowlist │ portal only     │\n├───────────────────────┼──────────────┼─────────────────┤\n│ open the portal       │ 'reached'    │ 'reached'       │\n│ page sends data out   │ 'reached'    │ 'refused (403)' │\n│ browser opens a link  │ 'reached'    │ 'refused (403)' │\n│ script sends data out │ 'reached'    │ 'reached'       │\n└───────────────────────┴──────────────┴─────────────────┘",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          632,
          2936,
          4498,
          4498,
          4498,
          4498,
          4498,
          4498,
          4498,
          4498
        ]
      }
    }
  ],
  "logins": [
    {
      "name": "first run",
      "code": "const result = await kernel.vaults.items.performOperation(ITEM, {\n  id_or_name: vaultId,\n  type: 'fill',\n  browser_id: browserId,\n  page_url: loginUrl, // must match the open page exactly\n  fields: [\n    { field: 'email', selector: '#email' },\n    { field: 'password', selector: '#password' },\n  ],\n}, { maxRetries: 0 }); // it types into a live form, so never retry blindly",
      "output": "browser ... ready in 1137 ms (headful)\nnot signed in, filling the login from the vault\nfill: completed\nsigned in",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          3363,
          4224,
          15033,
          15417
        ]
      }
    },
    {
      "name": "second run",
      "code": "// save_changes writes cookies back to the profile when the browser is deleted.\ncreate: { vaults: [{ id: vault.id }], profile: { name: NAME, save_changes: true } },\n\nlet landed = await open(browser.session_id, claimsUrl);",
      "output": "browser ... ready in 1656 ms (headful)\nalready signed in, from the saved profile",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          3662,
          4639
        ]
      }
    }
  ],
  "computer-controls": [
    {
      "name": "run.ts",
      "code": "const runner = claude.beta.messages.toolRunner({\n  model: MODEL,\n  max_tokens: 8000,\n  max_iterations: MAX_TURNS,\n  cache_control: { type: 'ephemeral' }, // each turn resends the whole conversation, so cache it\n  tools: [computer],\n  messages: [{ role: 'user', content: TASK }],\n});\n\nconfirm: async ({ member, input }) => {\n  const typing = member === 'type' || member === 'key';\n  const allowed = !typing || (await repl('repl.write(String(await onPortal()))')) === 'true';\n  console.log(`  ${allowed ? '' : 'refused: '}${member} ${JSON.stringify(input)}`);\n  return allowed;\n},",
      "output": "browser ... ready in 1867 ms (headful)\n  screenshot {}\n  left_click {\"coordinate\":[640,241]}\n  type {\"text\":\"billing@clinic.example\"}\n  left_click {\"coordinate\":[640,326]}\n  type {\"text\":\"{{password}}\"}\n  left_click {\"coordinate\":[640,391]}\n  wait {\"duration\":2}\n  screenshot {}\n\nSign-in worked: the page now shows the Claims table, \"Signed in as billing@clinic.example\". Three of the five claims haven't been paid:\n\nMCK-10432 — In review — Received 2026-11-10\nMCK-10440 — Denied — Missing referral number\nMCK-10452 — Pending information — Records requested 2026-11-30\n\nThe other two, MCK-10431 and MCK-10447, are marked Paid.\n\n3 turns, 10298 tokens in, 5047 from cache, 405 out\nchecked: all 3 unpaid claims are in the answer\nreplay: replays/computer-controls-2026-12-22T16-16-18-148Z.mp4",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          2206,
          4911,
          7572,
          10310,
          11330,
          13157,
          13895,
          15607,
          17609,
          20381,
          20381,
          20381,
          20381,
          20381,
          20381,
          20381,
          20381,
          20381,
          20382,
          20442,
          21912
        ]
      }
    }
  ],
  "live-view": [
    {
      "name": "run.ts",
      "code": "const browser = await kernel.browsers.create({\n  headless: opts.headless ?? false,\n  start_replay: opts.replay ?? false,\n  timeout_seconds: opts.timeoutSeconds ?? 300,\n  tags: { app: 'kernel-speedrun', block: opts.block },\n  ...opts.create,\n});\n\nconst watch = await kernel.browsers.liveView.create(browser.session_id, { scope: 'read', ttl_seconds: MINUTES * 60 });\n\nasync function waitForPerson() {\n  const deadline = Date.now() + MINUTES * 60_000;\n  while (Date.now() < deadline) {\n    const there = await run<boolean>(`return page.waitForURL(${JSON.stringify(claimsUrl)}, { timeout: 20000 }).then(() => true, () => false);`);\n    if (there) return;\n  }\n  throw new Error('Nobody signed in, so the script gave up.');\n}"
    }
  ],
  "telemetry": [
    {
      "name": "a failed run",
      "code": "telemetry: { browser: { page: { enabled: true }, system: { enabled: true } } },\n\nfor await (const { event } of kernel.browsers.telemetry.events(sessionId, { since: since.toISOString(), limit: 100 })) {",
      "run": "run.ts <site>",
      "output": "browser ... ready in 278 ms (headful)\nbrowser ... ready in 426 ms (headful)\n\ncurrent password: succeeded\n  what the script knew: read 5 claims\n  what telemetry shows:\n    /mock-portal\n    /mock-portal/claims\n  report saved to task ...\n\nold password: failed\n  what the script knew: locator.waitFor: Timeout 8000ms exceeded.\n  what telemetry shows:\n    /mock-portal\n    /mock-portal?error=1\n  report saved to task ...",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          886,
          1029,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898,
          11898
        ]
      }
    },
    {
      "name": "results over 30 days",
      "code": "const { groups } = await kernel.reports.query({\n  type: 'task.result',\n  task_filter: { metadata: LABEL },\n  group_by: ['data.result'],\n  aggregate: { operation: 'count_distinct', field: 'task_id' },\n  occurred_after: new Date(now - 30 * DAY).toISOString(),\n  occurred_before: new Date(now).toISOString(),\n});",
      "run": "run.ts --history",
      "output": "runs in the last 30 days, by result (new reports take about 75 minutes to show up)\n  failed: 1\n  succeeded: 1",
      "replay": {
        "command": "run.ts --history",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          594,
          595,
          595
        ]
      }
    }
  ],
  "browser-pools": [
    {
      "name": "create or acquire",
      "code": "await kernel.browserPools.create({ name: POOL, size: SIZE, timeout_seconds: IDLE_LIMIT, ...SETTINGS });\n\nconst fresh = await kernel.browsers.create({ timeout_seconds: IDLE_LIMIT, ...SETTINGS });\n\nconst browser = await kernel.browserPools.acquire(POOL, { acquire_timeout_seconds: 90 });",
      "output": "0 of 2 browsers ready after 0.18 s\n1 of 2 browsers ready after 23.16 s\n2 of 2 browsers ready after 79.14 s\n\ncreate a browser:      2.02 s\nacquire from the pool: 0.13 s",
      "replay": {
        "command": "run.ts",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          759,
          23740,
          79726,
          81747,
          81747,
          81937
        ]
      }
    },
    {
      "name": "four jobs, two browsers",
      "code": "await Promise.all(pages.map(async (url, i) => {\n  const started = performance.now();\n  const id = await acquire();\n  const waited = seconds(started);\n  try {\n    const title = await inBrowser(id, `await page.goto(${JSON.stringify(url)}); return page.title()`);\n    console.log(`  job ${i + 1} waited ${waited} for browser ${id.slice(0, 6)}: ${title}`);\n  } finally {\n    await release(id, true);\n  }\n}));",
      "output": "job 3 waited 0.24 s for browser p4yl3d: Example Domain\njob 1 waited 0.15 s for browser b0xwf7: Example Domain\njob 2 waited 2.10 s for browser b0xwf7: Example Domain\njob 4 waited 3.84 s for browser b0xwf7: Internet Assigned Numbers Authority",
      "replay": {
        "command": "run.ts",
        "date": "2026-12-22",
        "from": 82424,
        "skipped": true,
        "at": [
          83754,
          83962,
          84773,
          86717
        ]
      }
    },
    {
      "name": "reuse: true or false",
      "code": "await inBrowser(first, `await context.addCookies([{ name: 'user', value: 'first', url: 'https://example.com' }])`);\nawait release(first, reuse);\n\nconst next = await acquire();\nconst waited = seconds(started);\nconst cookies = await inBrowser(next, `return (await context.cookies('https://example.com')).map((c) => c.name + '=' + c.value)`) as string[];",
      "output": "reuse: true -> user=first (waited 0.14 s)\nreuse: false -> no cookies (waited 57.72 s)",
      "replay": {
        "command": "run.ts",
        "date": "2026-12-22",
        "from": 87202,
        "skipped": true,
        "at": [
          88678,
          200389
        ]
      }
    }
  ],
  "apps": [
    {
      "name": "run.ts",
      "code": "const appPolicy = {\n  statements: ['browsers:create', 'browsers:use', 'browsers:delete', 'invocations:write']\n    .map((action) => ({ action, resource: `projects/${project}/*` })),\n};\n\nconst { id } = await kernel.invocations.create({\n  app_name: APP,\n  action_name: 'download-claims',\n  version: VERSION,\n  async: true, // runs up to 15 minutes; without this the limit is 100 seconds\n  payload: JSON.stringify({ site }),\n});",
      "output": "app deployed in 18 s\nthe app downloaded /home/kernel/Downloads/claims.csv\n\nclaim,service_date,billed,status,note\nMCK-10431,2026-11-03,240.00,Paid,Paid 2026-11-24\nMCK-10432,2026-11-04,1180.50,In review,Received 2026-11-10\nMCK-10440,2026-11-09,95.00,Denied,Missing referral number\nMCK-10447,2026-11-12,410.00,Paid,Paid 2026-12-01\nMCK-10452,2026-11-18,675.25,Pending information,Records requested 2026-11-30\n\nbilled, by status:\nIn review: $1180.50\nDenied: $95.00\nPending information: $675.25\nPaid: $650.00\n\ndeployment deleted",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          18453,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          23446,
          25271
        ]
      }
    }
  ],
  "webmcp": [
    {
      "name": "run.ts",
      "code": "const { tools } = await kernel.browsers.webmcp.listTools(browser);\nreturn tools.filter((t) => t.source.page_url === page && !t.source.frame);\n\nconst result = await kernel.browsers.webmcp.invokeTool(browser, { tool_ref: tool.tool_ref, input, timeout_sec: 10 }, { maxRetries: 0 });",
      "output": "browser ... ready in 355 ms (headful)\n\nthe shop offers\n  add_to_cart: Add one product to the cart by id. Returns the new total in cents, with shipping.\n  search_products: Search the shop by name. Returns matching products with their id and price in cents.\n\nsearch_products \"notebook\"\n  Dot grid notebook, $14.50\n  Lined notebook, $12.00\n\nadd_to_cart \"Dot grid notebook\"\n  the tool says the total is $19.50\n  the page says the total is $19.50\n\nexample.com offers 0 tools",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          556,
          1648,
          1648,
          2239,
          2239,
          2763,
          2763,
          2763,
          2763,
          3319,
          3319,
          3319,
          3410,
          4003,
          4003
        ]
      }
    }
  ],
  "mcp-server": [
    {
      "name": "run.ts",
      "code": "const ALLOWED = ['manage_browsers', 'execute_playwright_code'];\n\nconst { tools } = await mcp.listTools();\nconst allowed = tools.filter((tool) => ALLOWED.includes(tool.name));\n\nconst runner = new Anthropic().beta.messages.toolRunner({\n  model: MODEL,\n  max_tokens: 8000,\n  max_iterations: MAX_TURNS,\n  cache_control: { type: 'ephemeral' }, // the tool descriptions are long and resent each turn, so cache them\n  tools: mcpTools(allowed, { callTool }),\n  messages: [{ role: 'user', content: TASK }],\n});",
      "output": "Kernel's MCP server offers 37 tools. Claude gets 2: manage_browsers, execute_playwright_code\n\n  manage_browsers create\n  execute_playwright_code if (!page.url().includes('travel_2')) await page.goto('https://books.toscrape.com/catalogue/category/books/tra\n  manage_browsers delete\n\nThe Road to Little Dribbling: Adventures of an American in Britain (Notes From a Small Island #2) — £23.21\n\n15976 tokens in, 43094 from cache, 677 out\nchecked: that is the cheapest one",
      "replay": {
        "command": "run.ts",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          1530,
          1530,
          3206,
          6346,
          8725,
          9527,
          9527,
          9527,
          9528,
          9939
        ]
      }
    }
  ],
  "api-keys": [
    {
      "name": "run.ts",
      "code": "policy: {\n  // Anything not listed here is refused.\n  statements: ['browsers:create', 'browsers:use', 'browsers:delete'].map((action) => ({ action, resource: `projects/${project}/*` })),\n},\n\nconst lookup = await attempt(() => limited.apiKeys.retrieve(key.id));\n\nawait kernel.apiKeys.delete(key.id);\ndeleted = true;\nconsole.log('key deleted');\nconsole.log(`use it again: ${await attempt(() => limited.browsers.list())}`);",
      "output": "browser ... ready in 290 ms (headless)\nopen a page: Example Domain\nlook up an API key: refused (403)\nlist API keys: the limited key sees 0, your own key sees 3\nkey deleted\nuse it again: refused (401)",
      "replay": {
        "command": "run.ts",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          948,
          2080,
          2257,
          2404,
          2519,
          2574
        ]
      }
    }
  ],
  "payments": [
    {
      "name": "the whole purchase",
      "code": "const FIELDS = [\n  { field: 'billing_name', selector: '#name' },\n  { field: 'number', selector: '#number' },\n  { field: 'expiration', format: 'MM/YY', selector: '#expiry' },\n  { field: 'cvc', selector: '#cvc' },\n] as const;\n\nconst result = await kernel.vaults.items.performOperation('card', {\n  id_or_name: vault.id, type: 'fill', browser_id: browser, page_url, fields: [...FIELDS],\n}, { maxRetries: 0 });",
      "run": "run.ts <site>",
      "output": "browser ... ready in 253 ms (headful)\nfound 2, cheapest: Lined notebook, $12.00\ntotal with shipping: $17.00, under the $20.00 limit\nwhat Kernel gives back about the card: {\"brand\":\"visa\",\"last4\":\"4242\"}\nfill: completed\nthe shop says: Order MOCK-5304 placed: $17.00, card ending 4242\nthe same card on example.com: refused (403 destination is not authorized; no fields were written. inspect the browser page and item state, fix the cause, then retry the fill; fill never submits the form)\nvault deleted",
      "replay": {
        "command": "run.ts <site>",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          968,
          2575,
          3185,
          3360,
          13880,
          14117,
          15007,
          15304
        ]
      }
    },
    {
      "name": "check the total and stop",
      "code": "const { products } = await callTool(browser, 'search_products', { query: WANT }) as { products: { id: string; name: string; cents: number }[] };\n\n// Check the total on the page itself, not what the tool said, before there is a card to spend.\nconst cents = Number(await run(browser, `return page.locator('#total').getAttribute('data-cents')`));\nif (!(cents > 0 && cents <= MAX_CENTS)) throw new Error(`The total is ${dollars(cents)}. The limit is ${dollars(MAX_CENTS)}.`);\nconsole.log(`total with shipping: ${dollars(cents)}, under the ${dollars(MAX_CENTS)} limit`);\nif (args.includes('--stop-before-paying')) return console.log('stopping before paying');",
      "run": "run.ts <site> --stop-before-paying",
      "output": "browser ... ready in 236 ms (headful)\nfound 2, cheapest: Lined notebook, $12.00\ntotal with shipping: $17.00, under the $20.00 limit\nstopping before paying\nvault deleted",
      "replay": {
        "command": "run.ts <site> --stop-before-paying",
        "date": "2026-12-22",
        "from": 0,
        "at": [
          831,
          2348,
          2959,
          2959,
          3254
        ]
      }
    }
  ]
};
const RESULTS = {
  "claim-status": "payer         claim      status               how\nMock payer A  MCK-10431  Paid                 script\nMock payer A  MCK-10432  In review            script\nMock payer A  MCK-10440  Denied               script\nMock payer A  MCK-10447  Paid                 script\nMock payer A  MCK-10452  Pending information  script\nMock payer B  MCB-20118  Paid                 new layout, matched by Claude\nMock payer B  MCB-20125  Denied               new layout, matched by Claude\nMock payer B  MCB-20131  In review            new layout, matched by Claude\nMock payer B  MCB-20139  Paid                 new layout, matched by Claude\nMock payer B  MCB-20144  not checked          the portal says \"Closed\", which isn't a status we know\nMock payer C  MCC-30207  not checked          the portal wants a code from someone's phone. Sign in by hand to check these\nMock payer C  MCC-30219  not checked          the portal wants a code from someone's phone. Sign in by hand to check these\nMock payer C  MCC-30222  not checked          the portal wants a code from someone's phone. Sign in by hand to check these\n\n9 of 13 claims checked in 16 s.",
  "signup-qualification": "Rubric: Kernel. Page picking: script. Deep dive: low confidence. Up to 6 pages per company.\n[1/15] dev@kay.ai: tier A, Portal agent, 3 pages, 3 quotes\n[3/15] dev@silnahealth.com: tier B, Portal agent, 3 pages, 2 quotes\n[2/15] dev@furtherai.com: tier A, Portal agent, 5 pages, 3 quotes\n[5/15] dev@lovable.dev: tier B, Volume platform, 6 pages, 2 quotes, deep dive 1 actions (1 quote the model cited did not match the page text and was dropped.)\n[7/15] dev@momentic.ai: tier A, Volume platform, 5 pages, 4 quotes\n[6/15] dev@replit.com: tier B, Volume platform, 9 pages, 4 quotes, deep dive 17 actions (B, Unknown, low confidence -> B, Volume platform, medium confidence)\n[8/15] dev@clay.com: tier B, Volume platform, 4 pages, 3 quotes\n[4/15] dev@tennr.com: tier B, Portal agent, 9 pages, 4 quotes, deep dive 20 actions (B, Portal agent, low confidence -> B, Portal agent, medium confidence)\n[9/15] dev@tryprofound.com: tier A, Volume platform, 6 pages, 3 quotes\n[11/15] dev@brex.com: tier C, Unknown, 7 pages, 6 quotes, deep dive 21 actions\n[10/15] dev@ramp.com: tier A, Portal agent, 7 pages, 4 quotes, deep dive 19 actions (C, Unknown, low confidence -> A, Portal agent, medium confidence)\n[12/15] dev@hebbia.com: tier C, Unknown, 8 pages, 2 quotes, deep dive 20 actions\n[15/15] someone@gmail.com: tier C, Unknown, 0 pages, 0 quotes (Personal email. Leave on self-serve, ask \"What are you building?\" at signup, and watch first-week usage.)\n[13/15] dev@linear.app: tier C, Not a fit, 5 pages, 0 quotes\n[14/15] dev@mailchimp.com: tier C, Not a fit, 5 pages, 3 quotes\n\nWrote out/report.html, out/triage.csv and out/triage.md, plus recordings in out/replays. A: 5, B: 5, C: 5."
};
