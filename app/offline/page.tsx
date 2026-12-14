import type { Metadata } from 'next';
import { WifiOff } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { fieldCopy } from '@/lib/copy/field';
import { OfflineLinks } from '@/components/offline/OfflineLinks';

export const metadata: Metadata = { title: 'Offline', robots: { index: false } };

// Shown by the service worker when a page is not available offline.
export default async function Offline() {
  const { lang } = await getDict();
  const c = fieldCopy(lang);
  return (
    <main className="grid min-h-dvh place-items-center bg-page px-4">
      <div className="card flex max-w-md flex-col items-center gap-4 p-8 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-surface-2 text-ink-2"><WifiOff className="size-7" aria-hidden /></span>
        <h1 className="text-2xl font-semibold">{c.offlineTitle}</h1>
        <p className="text-ink-2">{c.offlineLead}</p>
        <OfflineLinks openField={c.openField} retry={c.retry} />
      </div>
    </main>
  );
}
