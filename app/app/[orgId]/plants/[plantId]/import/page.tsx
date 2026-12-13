import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { importCopy } from '@/lib/copy/importing';
import { currentUser } from '@/lib/supabase/server';
import { catalogOf, membershipIn, plantIn } from '@/lib/data';
import { ImportWizard } from '@/components/equipment/ImportWizard';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: importCopy(lang).title };
}

export default async function ImportPage({ params }: { params: Promise<{ orgId: string; plantId: string }> }) {
  const { orgId, plantId } = await params;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const plant = await plantIn(orgId, plantId);
  if (!plant) notFound();
  const { lang } = await getDict();
  const c = importCopy(lang);
  const { types, models } = await catalogOf(orgId);
  const kindOf = new Map(types.map((t) => [t.id, t.position_kind]));
  const back = `/app/${orgId}/plants/${plant.id}#structure`;
  return (
    <div className="flex flex-col gap-6">
      <Link href={back} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{plant.code} · {plant.name}</Link>
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 max-w-3xl text-ink-2">{c.lead}</p></header>
      <ImportWizard c={c} lang={lang} orgId={orgId} plantId={plant.id} backHref={back}
        models={models.map((m) => ({ id: m.id, manufacturer: m.manufacturer, model: m.model, typeKind: kindOf.get(m.type_id) ?? '' }))} />
    </div>
  );
}
