// Shared by the challenge functions. Files starting with _ are not routes on Vercel.
import { createHmac, timingSafeEqual } from 'node:crypto';

// Every level that has a challenge page. The slug is the page at /c/<slug>.
export const CHALLENGES = new Set(['browsers']);

const SECRET = process.env.GAUNTLET_SECRET || 'dev-only-secret';

// On Vercel the secret must be set, or anyone could work out the codes.
export function configError() {
  if (process.env.VERCEL_ENV && !process.env.GAUNTLET_SECRET) return json({ error: 'GAUNTLET_SECRET is not set' }, 500);
  return null;
}

export const validPlayer = (p) => typeof p === 'string' && /^[a-z0-9-]{2,24}$/.test(p);
export const validLevel = (l) => typeof l === 'string' && CHALLENGES.has(l);

// Each player gets their own code for each level, so codes can't be passed around.
// Nothing is stored: the code is worked out from the secret every time.
export function codeFor(player, level) {
  const h = createHmac('sha256', SECRET).update(`${level}:${player}`).digest();
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 letters, no 0/O or 1/I
  let s = '';
  for (let i = 0; i < 8; i++) s += abc[h[i] % 32];
  return `KG-${s.slice(0, 4)}-${s.slice(4)}`;
}

export function sameCode(a, b) {
  const x = Buffer.from(String(a).trim().toUpperCase()), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
