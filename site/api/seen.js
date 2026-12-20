// What a site can see about whoever just visited: the address the request came from, and the browser it claims to be.
// The Site access block opens this page. It stores nothing.
export function GET(request) {
  const seen = { ip: request.headers.get('x-real-ip'), browser: request.headers.get('user-agent') };
  return Response.json(seen, { headers: { 'cache-control': 'no-store' } });
}
