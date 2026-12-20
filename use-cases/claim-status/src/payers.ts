// What the script expects from each portal. Adding a payer means adding an entry here.
// Claims are read by column heading, so a layout is the list of headings on the page.

export interface Layout {
  claim: string; // the heading of the column holding the claim number, and so on
  serviceDate: string;
  billed: string;
  status: string;
}

export interface Payer {
  name: string; // as written in claims.csv
  loginPath: string;
  claimsPath: string;
  headings: string[]; // every heading on the claims table, in order. Any difference means the page changed.
  layout: Layout;
}

const usual = {
  headings: ['Claim', 'Service date', 'Billed', 'Status', 'Note'],
  layout: { claim: 'Claim', serviceDate: 'Service date', billed: 'Billed', status: 'Status' },
};

export const PAYERS: Payer[] = [
  { name: 'Mock payer A', loginPath: '/mock-portal', claimsPath: '/mock-portal/claims', ...usual },
  // B used to look like A. It has been redesigned since this was written, and this entry is out of date on purpose.
  { name: 'Mock payer B', loginPath: '/mock-portal/b', claimsPath: '/mock-portal/b/claims', ...usual },
  { name: 'Mock payer C', loginPath: '/mock-portal/c', claimsPath: '/mock-portal/c/claims', ...usual },
];

// The wordings a person has agreed on. Anything else on a portal is left for a person to read.
export const STATUSES = ['Paid', 'In review', 'Denied', 'Pending information'];
