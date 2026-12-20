# Browser pools

Keeps two browsers running ahead of time and shares them between four jobs. Then it shows what one user's job can leave behind for the next.

**Features used:** [Browser pools](https://www.kernel.sh/docs/browsers/pools.md)

## Run it

From the root of the repo, with your key in `.env`:

```bash
npx tsx building-blocks/browser-pools/run.ts
```

It takes about three and a half minutes, mostly waiting for browsers to start. One run printed:

```
1 of 2 browsers ready after 27.37 s
2 of 2 browsers ready after 85.63 s

create a browser:      1.15 s
acquire from the pool: 0.15 s

four jobs, two browsers
  job 1 waited 0.14 s for browser f75i2v: Example Domain
  job 4 waited 0.26 s for browser uovktd: Internet Assigned Numbers Authority
  job 2 waited 2.00 s for browser f75i2v: Example Domain
  job 3 waited 3.92 s for browser f75i2v: Example Domain

what the next user finds
  reuse: true -> user=first (waited 0.14 s)
  reuse: false -> no cookies (waited 58.06 s)
```

## How it works

1. **Create** a pool with a size and one set of browser settings. Kernel starts the browsers in the background.
2. **Acquire** a browser when a job needs one. If none is free, the job waits for one.
3. **Release** it when the job is done. With `reuse: true` the same browser goes back as it is, cookies and open pages included. With `reuse: false` it is destroyed and a new one takes its place.
4. The script deletes the pool at the end.

## Before you use this for real

- **Use `reuse: false` when jobs belong to different people.** Otherwise the next person can get the last person's login.
- `reuse: false` has a cost: the replacement took about a minute here. Size the pool for that.
- Pools fill slowly. Most accounts can add 25% of the pool's size per minute, so create the pool when you deploy, not when a job arrives.
- Every browser in the pool counts toward your concurrent browser limit, whether it's in use or not. Idle ones aren't billed.
- An acquired browser that sits idle past `timeout_seconds` is taken back. Set it longer than the longest pause in a job.
- For a plain headless browser, creating one on demand can be just as fast. Pools help most when browsers have settings that slow their start, or when many jobs arrive at once.
