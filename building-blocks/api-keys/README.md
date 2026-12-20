# API keys

Makes an API key that can only use browsers, then tries a few other things with it.

A second example uses Kernel from GitHub Actions with no key at all.

**Features used:** [API keys](https://www.kernel.sh/docs/info/api-keys.md), [API key permissions](https://www.kernel.sh/docs/info/api-key-permissions.md), [Workload identity federation](https://www.kernel.sh/docs/info/workload-identity/overview.md)

## Run it

From the root of the repo, with `KERNEL_API_KEY` in `.env`:

```bash
npx tsx building-blocks/api-keys/run.ts
```

This creates a key in your Kernel account and deletes it at the end. If you stop the script partway, the key stops working after an hour.

```
open a page: Example Domain
look up an API key: refused (403)
list API keys: the limited key sees 0, your own key sees 3
key deleted
use it again: refused (401)
```

A 403 means Kernel knows the key but it isn't allowed to do that. A 401 means Kernel doesn't accept the key at all.

## How it works

1. **Make the key.** Its policy lists three things it may do: create, use and delete browsers. Kernel refuses anything that isn't on the list. The key belongs to one project and expires in an hour.
2. **Use it for its job.** The limited key opens a browser, loads a page and deletes the browser.
3. **Ask for something else.** The script looks up an API key with it, then lists the API keys.
4. **Delete the key and use it again.**

Kernel shows a new key once, when you create it. The script keeps it in memory and never prints it.

## Before you use this for real

- **An empty list doesn't mean there's nothing there.** If a limited key lists something it has no right to see, it gets a list with those things left out, not an error.
- **The policy covers every browser in the project,** not only the ones this key opened. Use separate projects to keep customers or teams apart.
- **Starting an app takes more than you'd expect.** A key that starts an [app](../apps) also needs every permission the app has.
- **For servers and CI, use workload identity federation instead,** as below. Kernel recommends it there, because there's no key to leak.

## With no key: GitHub Actions

`workload-identity.ts` opens a page from a GitHub Actions job. No Kernel key is stored in GitHub. The job asks GitHub for a signed token saying which repository, workflow and branch it is. Kernel checks that against a rule you set up, and returns a token that lasts a few minutes. The SDK does the exchange itself.

From the job's log, in a repository with no secrets:

```
browser nnczkqua9vroylmmsbm0s5j0 ready in 1212 ms (headless)
open a page with no API key: Example Domain
```

Set it up once, as an admin of your Kernel organization:

1. In the [dashboard](https://dashboard.onkernel.com), go to **Keys**, **Workload identity**, **Connect workload**, **GitHub Actions**.
2. Describe the job: your repository, the workflow `.github/workflows/workload-identity.yml`, and the branch. Allow `push` and `workflow_dispatch`.
3. Under permissions, give it only `browsers:create`, `browsers:use` and `browsers:delete`.
4. Create a service account for it, then turn on the issuer and the rule.
5. In GitHub, add the rule ID as a repository variable called `KERNEL_FEDERATION_RULE_ID`. It isn't a secret. The job is skipped until it's there.

The rule only accepts the branch you name, so change it if the work moves to another branch. The job runs when something in this folder is pushed. Kernel's [GitHub Actions guide](https://www.kernel.sh/docs/info/workload-identity/github-actions.md) covers each step.
