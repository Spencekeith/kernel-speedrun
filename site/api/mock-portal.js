// The mock payer portal. vercel.json sends these two addresses here:
//   POST /mock-portal/sign-in   checks the form, sets a cookie, goes to the claims page
//   GET  /mock-portal/claims    the claims table, or back to the login page without a session
// Files starting with _ are not routes on Vercel.
import { ACCOUNT, CLAIMS } from './_claims.js';

const HOURS = 24; // how long a sign-in lasts
const go = (location, headers = {}) => new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store', ...headers } });

export async function POST(request) {
  const form = await request.formData().catch(() => new FormData());
  if (form.get('email') !== ACCOUNT.email || form.get('password') !== ACCOUNT.password) return go('/mock-portal?error=1');
  // The cookie is just an expiry time, unsigned. A real portal would never do this; there is nothing to protect here.
  const until = Date.now() + HOURS * 3600_000;
  return go('/mock-portal/claims', { 'set-cookie': `mock_session=${until}; Path=/mock-portal; Max-Age=${HOURS * 3600}; HttpOnly; SameSite=Lax` });
}

export function GET(request) {
  const until = Number(/(?:^|;\s*)mock_session=(\d+)/.exec(request.headers.get('cookie') ?? '')?.[1]);
  if (!(until > Date.now())) return go('/mock-portal');
  const rows = CLAIMS.map((c) => `<tr><td>${c.id}</td><td>${c.service}</td><td>$${c.billed.toFixed(2)}</td><td>${c.status}</td><td>${c.note}</td></tr>`).join('\n        ');
  return new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Claims · Mock payer portal</title>
<link rel="stylesheet" href="/mock-portal/portal.css">
</head>
<body>
<p class="mock">This is a mock portal for a demo. The payer and the claims are made up.</p>
<main class="wide">
  <h1>Claims</h1>
  <p>Signed in as ${ACCOUNT.email}</p>
  <div class="scroll">
    <table id="claims">
      <thead><tr><th>Claim</th><th>Service date</th><th>Billed</th><th>Status</th><th>Note</th></tr></thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>
</main>
</body>
</html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
