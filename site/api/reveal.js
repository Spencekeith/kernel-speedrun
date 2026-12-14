// GET /api/reveal?level=browsers&player=spencer
// Called by a challenge page's own JavaScript. Returns the player's code for that level.
//
// Not airtight, by design: someone reading the page source can call this by hand.
// It is meant to be easy to pass the right way and annoying to fake.
import { codeFor, configError, json, validLevel, validPlayer } from './_lib.js';

export function GET(request) {
  const bad = configError();
  if (bad) return bad;
  const url = new URL(request.url);
  const level = url.searchParams.get('level'), player = url.searchParams.get('player');
  if (!validLevel(level)) return json({ error: 'unknown level' }, 404);
  if (!validPlayer(player)) return json({ error: 'player must be 2 to 24 lowercase letters, numbers or dashes' }, 400);
  // Real browsers mark a fetch from the page itself as same-origin. curl sends nothing.
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return json({ error: 'load the challenge page in a browser' }, 403);
  return json({ code: codeFor(player, level) });
}
