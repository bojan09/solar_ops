// The operator's legal details for /privacy and /terms, set as environment variables (Vercel → Settings →
// Environment Variables, then redeploy). Until all four are set and LEGAL_REVIEWED=1, the pages show the
// draft notice and ask search engines not to index them.
//   LEGAL_NAME      legal entity name           e.g. Солар Опс ДООЕЛ Скопје
//   LEGAL_ADDRESS   registered address
//   LEGAL_ID        ЕМБС (company number)
//   LEGAL_EMAIL     privacy and contact e-mail
//   LEGAL_REVIEWED  1 once a lawyer has approved the text
//   LEGAL_EMAIL_PROVIDER  optional, who sends e-mail (default: Google, Gmail)

export type Operator = { name: string; address: string; id: string; email: string; emailProvider: string; complete: boolean; final: boolean };

const v = (k: string) => (process.env[k] ?? '').trim();

export function operator(): Operator {
  const o = { name: v('LEGAL_NAME'), address: v('LEGAL_ADDRESS'), id: v('LEGAL_ID'), email: v('LEGAL_EMAIL'), emailProvider: v('LEGAL_EMAIL_PROVIDER') || 'Google (Gmail)' };
  const complete = Boolean(o.name && o.address && o.id && o.email);
  return { ...o, complete, final: complete && v('LEGAL_REVIEWED') === '1' };
}
