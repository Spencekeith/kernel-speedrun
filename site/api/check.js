// POST /api/check  { level, player, code }  ->  { ok: true | false }
import { codeFor, configError, json, sameCode, validLevel, validPlayer } from './_lib.js';

export async function POST(request) {
  const bad = configError();
  if (bad) return bad;
  let body;
  try { body = await request.json(); } catch { return json({ error: 'send JSON' }, 400); }
  const { level, player, code } = body ?? {};
  if (!validLevel(level)) return json({ error: 'unknown level' }, 404);
  if (!validPlayer(player)) return json({ error: 'bad player name' }, 400);
  if (typeof code !== 'string' || code.length > 40) return json({ error: 'bad code' }, 400);
  return json({ ok: sameCode(code, codeFor(player, level)) });
}
