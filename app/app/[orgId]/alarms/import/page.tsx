import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Info } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { alarmsCopy } from '@/lib/copy/alarms';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, plantsOf } from '@/lib/data';
import { AlarmImport } from '@/components/alarms/AlarmImport';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: alarmsCopy(lang).importTitle };
}

export default async function AlarmImportPage({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<{ plant?: string }> }) {
  const { orgId } = await params;
  const { plant } = await searchParams;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const plants = await plantsOf(orgId);
  if (!plants.length) notFound();
  const { lang } = await getDict();
  const c = alarmsCopy(lang);
  const back = `/app/${orgId}/alarms`;
  return (
    <div className="flex flex-col gap-6">
      <Link href={back} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.title}</Link>
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.importTitle}</h1><p className="mt-1 max-w-3xl text-ink-2">{c.importLead}</p></header>
      <p className="flex max-w-3xl items-start gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-ink" role="note"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{c.unverified}</p>
      <AlarmImport c={c} orgId={orgId} backHref={back} plants={plants.map((p) => ({ id: p.id, label: `${p.code} · ${p.name}` }))}
        initialPlant={plants.some((p) => p.id === plant) ? plant! : plants[0].id} />
    </div>
  );
}
