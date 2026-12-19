# Payments

Buys one item in a mock shop. Kernel types the card into the checkout from a vault, so whatever drives the browser is never handed the card number.

The shop is fake, and so is the card: it's the public test number 4242 4242 4242 4242, which can't be charged.

**Features used:** [Payments](https://www.kernel.sh/docs/payments/overview.md) with a [single-use card](https://www.kernel.sh/docs/payments/cards-you-hold/single-use-cards.md), [filling browser fields](https://www.kernel.sh/docs/vaults/fill.md) and [WebMCP](https://www.kernel.sh/docs/browsers/webmcp.md)

## Run it

From the root of the repo, with `KERNEL_API_KEY` in `.env`. `<site>` is where you deployed `site/`. It can't be localhost, because the browser runs in Kernel's cloud.

Fill the cart, check the total and stop:

```bash
npx tsx building-blocks/payments/run.ts <site> --stop-before-paying
```

```
found 2, cheapest: Lined notebook, $12.00
total with shipping: $17.00, under the $20.00 limit
stopping before paying
vault deleted
```

The whole purchase:

```bash
npx tsx building-blocks/payments/run.ts <site>
```

```
found 2, cheapest: Lined notebook, $12.00
total with shipping: $17.00, under the $20.00 limit
what Kernel gives back about the card: {"brand":"visa","last4":"4242"}
fill: completed
the shop says: Order MOCK-25937 placed: $17.00, card ending 4242
the same card on example.com: refused (403 destination is not authorized; no fields were written. ...)
vault deleted
```

## How it works

1. **Attach a vault.** The script creates a vault and attaches it when it creates the browser. It can't be attached later.
2. **Shop with WebMCP.** The mock shop offers two tools to agents, `search_products` and `add_to_cart`. The script calls them instead of working out which buttons to click.
3. **Check the total.** It reads the total from the page and stops if it's over the limit. No card is stored until this passes.
4. **Store the card.** The card goes into the vault for this one purchase, tied to the shop's address, and expires in 10 minutes.
5. **Fill and submit.** Kernel types the card into the form and reports whether it worked, not what it typed. The script then places the order once and reads the shop's confirmation.
6. **Try the wrong site.** It asks Kernel to fill the same card on example.com, which Kernel refuses.
7. **Delete the vault**, and the card with it.

There's no AI in this one. The steps are fixed, so you can see what each part does.

## Before you use this for real

- **Your server sees the card here.** This suits a company that issues its own cards. To pay with a customer's card, use Kernel's [hosted card page](https://www.kernel.sh/docs/payments/users-card/overview.md), so the number never reaches your server.
- **The card is on the page once it's filled.** An agent that can run code in that browser could read it. Fill and submit from your own code.
- **Kernel doesn't enforce the amount.** Check the total yourself and set a limit with whoever issues the card.
- **Never retry a payment automatically.** If you don't know whether it went through, check with the shop.
- Few sites offer WebMCP tools yet. It's a draft standard, so plan to use the page itself as well.
