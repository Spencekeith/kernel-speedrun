// The mock payer portal. vercel.json sends these two addresses here:
//   POST /mock-portal/sign-in   checks the form, sets a cookie, goes to the claims page
//   GET  /mock-portal/claims    the claims table, or back to the login page without a session
// Files starting with _ are not routes on Vercel.
import { ACCOUNT, CLAIMS } from './_claims.js';
import { newSession, signedIn } from './_session.js';

const go = (location, headers = {}) => new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store', ...headers } });

export async function POST(request) {
  const form = await request.formData().catch(() => new FormData());
  if (form.get('email') !== ACCOUNT.email || form.get('password') !== ACCOUNT.password) return go('/mock-portal?error=1');
  return go('/mock-portal/claims', { 'set-cookie': newSession() });
}

export function GET(request) {
  if (!signedIn(request)) return go('/mock-portal');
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
  <p><a href="/mock-portal/claims.csv">Download CSV</a></p>
</main>
</body>
</html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
