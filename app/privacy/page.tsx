import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legalDoc } from '@/lib/copy/legal';
import { operator } from '@/lib/legal-entity';
import { getLang } from '@/lib/i18n';

// Indexed only once the operator's details are set and LEGAL_REVIEWED=1 (lib/legal-entity.ts).
export async function generateMetadata(): Promise<Metadata> {
  const op = operator();
  return { title: legalDoc('privacy', await getLang(), op).title, robots: { index: op.final } };
}

export default async function Page() {
  const lang = await getLang();
  return <LegalPage doc={legalDoc('privacy', lang, operator())} lang={lang} />;
}
