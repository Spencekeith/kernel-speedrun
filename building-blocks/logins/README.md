# Logins

Sign in to an account without your code holding the password, and stay signed in for the next run.

**Features used:** [Vaults](https://www.kernel.sh/docs/vaults/overview.md), [Profiles](https://www.kernel.sh/docs/browsers/profiles.md), [Managed auth](https://www.kernel.sh/docs/auth/managed-auth.md)

## Run it

It signs in to the mock payer portal in `site/mock-portal`. Kernel's browsers run in the cloud and can't reach your machine, so use a deployed copy of the site. From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/logins/run.ts https://your-site.vercel.app
```

The first run prints a link to a form hosted by Kernel. Enter the mock account from [`site/api/_claims.js`](../../site/api/_claims.js), and the script carries on. Run it again and it goes straight to the claims.

With the login already in the vault, the first run printed this, then the claims:

```
not signed in, filling the login from the vault
fill: completed
signed in
```

The second run:

```
already signed in, from the saved profile
```

To try the other way, or to clean up:

```bash
npx tsx building-blocks/logins/run.ts https://your-site.vercel.app --managed   # Kernel runs the login
npx tsx building-blocks/logins/run.ts --reset                                  # delete what the script saved
```

## How it works

1. The **vault** holds the login. You type it into Kernel's form, so it never passes through this script.
2. The script opens the claims page. With no session, the portal sends it to the login page.
3. The script tells Kernel which boxes to **fill**. Kernel types the values in and reports only whether it worked. The script then clicks the button.
4. The **profile** keeps the cookies when the browser is deleted. The next browser starts with them and skips the login.

If the portal's session has expired, the next run fills the login again from the vault.

## Vault and profile, or managed auth

| | Vault + profile | Managed auth |
|---|---|---|
| Who runs the login | Your script or agent | Kernel |
| When the session expires | You sign in again | Kernel tries to. It isn't guaranteed. |
| Good for | Control over each step, or a login in the middle of a task | Many accounts you don't want to write login code for |

They keep separate logins, so trying both here means entering the password twice. A real project would normally pick one. Managed auth's sign-in link opens only once: if you close the page, run the script again for a new link.

## What this does and doesn't protect

The password stays out of your code, your logs and a model's context. It is still typed into a real page, so scripts on that page can read it, and so can an agent with full control of the browser. Check where you are before you fill: a vault login isn't tied to one site.
