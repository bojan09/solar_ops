import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { productionCopy } from '@/lib/copy/production';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, plantsOf } from '@/lib/data';
import { todayIso } from '@/lib/dates';
import { ProductionImport } from '@/components/production/ProductionImport';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: productionCopy(lang).importTitle };
}

export default async function ProductionImportPage({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<{ plant?: string }> }) {
  const { orgId } = await params;
  const { plant } = await searchParams;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const plants = await plantsOf(orgId);
  if (!plants.length) notFound();
  const { lang } = await getDict();
  const c = productionCopy(lang);
  const back = `/app/${orgId}/production`;
  return (
    <div className="flex flex-col gap-6">
      <Link href={back} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.title}</Link>
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.importTitle}</h1><p className="mt-1 max-w-3xl text-ink-2">{c.importLead}</p></header>
      <ProductionImport c={c} orgId={orgId} backHref={back} today={todayIso()} plants={plants.map((p) => ({ id: p.id, label: `${p.code} · ${p.name}` }))}
        initialPlant={plants.some((p) => p.id === plant) ? plant! : plants[0].id} />
    </div>
  );
}
