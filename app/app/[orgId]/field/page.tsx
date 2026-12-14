import type { Metadata } from 'next';
import { getDict } from '@/lib/i18n';
import { fieldCopy } from '@/lib/copy/field';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { todayIso } from '@/lib/dates';
import { FieldApp } from '@/components/offline/FieldApp';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: fieldCopy(lang).title };
}

// Field mode. The page itself carries no work data (the service worker may keep a copy for offline use);
// the technician's work comes from the phone's IndexedDB snapshot and the live database when online.
export default async function Field({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const user = (await currentUser())!;
  await membershipIn(orgId, user.id); // the layout already returned 404 for non-members
  const { lang } = await getDict();
  const c = fieldCopy(lang);
  return (
    <div className="flex flex-col gap-6">
      <header className="max-w-2xl"><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></header>
      <FieldApp c={c} orgId={orgId} userId={user.id} today={todayIso()} />
    </div>
  );
}
