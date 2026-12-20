// The mock portal's sign-in. The cookie is just an expiry time, unsigned.
// A real portal would never do this; there is nothing to protect here.
const HOURS = 24; // how long a sign-in lasts

export const newSession = () =>
  `mock_session=${Date.now() + HOURS * 3600_000}; Path=/mock-portal; Max-Age=${HOURS * 3600}; HttpOnly; SameSite=Lax`;

export const signedIn = (request) =>
  Number(/(?:^|;\s*)mock_session=(\d+)/.exec(request.headers.get('cookie') ?? '')?.[1]) > Date.now();
