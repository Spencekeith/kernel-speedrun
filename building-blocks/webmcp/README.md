# WebMCP

Uses the tools a website offers to agents, instead of working out what to click. The mock shop offers two: one searches, the other adds to the cart.

**Features used:** [WebMCP](https://www.kernel.sh/docs/browsers/webmcp.md), and [Playwright execution](https://www.kernel.sh/docs/browsers/playwright-execution.md) to open pages and check the result

## Run it

From the root of the repo, with `KERNEL_API_KEY` in `.env`. `<site>` is where you deployed `site/`. It can't be localhost, because the browser runs in Kernel's cloud.

```bash
npx tsx building-blocks/webmcp/run.ts <site>
```

```
the shop offers
  add_to_cart: Add one product to the cart by id. Returns the new total in cents, with shipping.
  search_products: Search the shop by name. Returns matching products with their id and price in cents.

search_products "notebook"
  Dot grid notebook, $14.50
  Lined notebook, $12.00

add_to_cart "Dot grid notebook"
  the tool says the total is $19.50
  the page says the total is $19.50

example.com offers 0 tools
```

## How it works

1. **The site registers its tools.** Each has a name, a description and the input it expects. The shop does this at the bottom of `site/mock-shop/index.html`.
2. **The script asks Kernel for the list.** It covers every open tab and frame, and two sites can use the same tool name. So the script keeps only the tools that came from the shop's own page.
3. **It calls a tool** by passing back the reference Kernel gave it, along with the input.
4. **It checks the page.** The total in the cart should match what the tool said.
5. **It tries a site with no tools.** example.com offers none, as most sites do today.

There's no AI in this one. With a model, you'd hand it the list and let it choose.

WebMCP isn't the [MCP server](../mcp-server). There, Kernel offers tools for running a browser. Here, the website offers tools for using that site.

## Before you use this for real

- **Have another way in.** WebMCP is a draft standard and few sites support it, so plan to use the page itself as well.
- **The site writes the descriptions and the answers.** They could be wrong, or written to mislead an agent. Check anything that matters on the page.
- **Don't retry a call automatically.** The first one may have worked even if the answer got lost.
- A tool can fill in a form and leave it unsent. Kernel reports that as `awaiting_submission`, and you decide whether to send it.
