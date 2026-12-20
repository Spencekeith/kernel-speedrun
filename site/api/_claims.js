// The mock payer portal's data. Everything here is made up: the payer, the account and the claims.
// The account is public on purpose. It protects nothing.
export const ACCOUNT = { email: 'billing@clinic.example', password: 'mock-claims-demo' };

export const CLAIMS = [
  { id: 'MCK-10431', service: '2026-11-03', billed: 240.0, status: 'Paid', note: 'Paid 2026-11-24' },
  { id: 'MCK-10432', service: '2026-11-04', billed: 1180.5, status: 'In review', note: 'Received 2026-11-10' },
  { id: 'MCK-10440', service: '2026-11-09', billed: 95.0, status: 'Denied', note: 'Missing referral number' },
  { id: 'MCK-10447', service: '2026-11-12', billed: 410.0, status: 'Paid', note: 'Paid 2026-12-01' },
  { id: 'MCK-10452', service: '2026-11-18', billed: 675.25, status: 'Pending information', note: 'Records requested 2026-11-30' },
];

// Mock payer B, after its redesign. `previous` is what the portal said last month.
export const CLAIMS_B = [
  { id: 'MCB-20118', service: 'Nov 2, 2026', billed: '$320.00', previous: 'In review', current: 'Paid', details: 'Paid Dec 4, 2026' },
  { id: 'MCB-20125', service: 'Nov 6, 2026', billed: '$1,460.75', previous: 'In review', current: 'Denied', details: 'Prior authorization missing' },
  { id: 'MCB-20131', service: 'Nov 10, 2026', billed: '$88.00', previous: 'In review', current: 'In review', details: 'Received Nov 16, 2026' },
  { id: 'MCB-20139', service: 'Nov 13, 2026', billed: '$540.00', previous: 'Pending information', current: 'Paid', details: 'Paid Dec 11, 2026' },
  { id: 'MCB-20144', service: 'Nov 20, 2026', billed: '$212.40', previous: 'In review', current: 'Closed', details: 'See letter dated Dec 8, 2026' },
];
