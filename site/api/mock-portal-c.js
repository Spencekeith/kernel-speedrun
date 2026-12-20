// Mock payer C: the password works, then it asks for a code from someone's phone.
// No code is ever sent, so nobody gets past that page.
import { ACCOUNT } from './_claims.js';

const go = (location) => new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store' } });

export async function POST(request) {
  const form = await request.formData().catch(() => new FormData());
  if (form.get('email') !== ACCOUNT.email || form.get('password') !== ACCOUNT.password) return go('/mock-portal/c?error=1');
  return go('/mock-portal/c/code');
}

export function GET() {
  return go('/mock-portal/c');
}
