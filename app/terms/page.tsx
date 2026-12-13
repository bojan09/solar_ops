import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legalDoc } from '@/lib/copy/legal';
import { getLang } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: legalDoc('terms', await getLang()).title, robots: { index: false } };
}

export default async function Page() {
  const lang = await getLang();
  return <LegalPage doc={legalDoc('terms', lang)} lang={lang} />;
}
