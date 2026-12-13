import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legalDoc } from '@/lib/copy/legal';
import { getLang } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: legalDoc('privacy', await getLang()).title, robots: { index: false } };
}

export default async function Page() {
  const lang = await getLang();
  return <LegalPage doc={legalDoc('privacy', lang)} lang={lang} />;
}
