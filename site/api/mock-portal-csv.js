// The mock payer portal's "Download CSV" link. vercel.json sends GET /mock-portal/claims.csv here.
import { CLAIMS } from './_claims.js';
import { signedIn } from './_session.js';

export function GET(request) {
  if (!signedIn(request)) return new Response(null, { status: 303, headers: { location: '/mock-portal', 'cache-control': 'no-store' } });
  const rows = CLAIMS.map((c) => [c.id, c.service, c.billed.toFixed(2), c.status, c.note].join(','));
  return new Response(['claim,service_date,billed,status,note', ...rows, ''].join('\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="claims.csv"', 'cache-control': 'no-store' },
  });
}
