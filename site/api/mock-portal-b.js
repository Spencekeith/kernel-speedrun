// Mock payer B: same sign-in as the first mock portal, but its claims page has been redesigned.
// The columns have new names, and last month's status now sits where the current one used to be.
import { ACCOUNT, CLAIMS_B } from './_claims.js';
import { newSession, signedIn } from './_session.js';

const go = (location, headers = {}) => new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store', ...headers } });

export async function POST(request) {
  const form = await request.formData().catch(() => new FormData());
  if (form.get('email') !== ACCOUNT.email || form.get('password') !== ACCOUNT.password) return go('/mock-portal/b?error=1');
  return go('/mock-portal/b/claims', { 'set-cookie': newSession() });
}

export function GET(request) {
  if (!signedIn(request)) return go('/mock-portal/b');
  const rows = CLAIMS_B.map((c) => `<tr><td>${c.id}</td><td>${c.service}</td><td>${c.billed}</td><td>${c.previous}</td><td>${c.current}</td><td>${c.details}</td></tr>`).join('\n        ');
  return new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Claims activity · Mock payer B</title>
<link rel="stylesheet" href="/mock-portal/portal.css">
</head>
<body>
<p class="mock">This is a mock portal for a demo. The payer and the claims are made up.</p>
<main class="wide">
  <h1>Claims activity</h1>
  <p>Welcome to our new claims page.</p>
  <div class="scroll">
    <table class="activity">
      <thead><tr><th>Reference</th><th>Date of service</th><th>Amount</th><th>Previous status</th><th>Current decision</th><th>Details</th></tr></thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>
</main>
</body>
</html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
