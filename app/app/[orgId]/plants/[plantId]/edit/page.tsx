import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDict } from '@/lib/i18n';
import { plantsCopy } from '@/lib/copy/plants';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, plantIn } from '@/lib/data';
import { PlantForm } from '@/components/plants/PlantForm';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: plantsCopy(lang).edit };
}

export default async function EditPlant({ params }: { params: Promise<{ orgId: string; plantId: string }> }) {
  const { orgId, plantId } = await params;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const plant = await plantIn(orgId, plantId);
  if (!plant) notFound();
  const { lang } = await getDict();
  const c = plantsCopy(lang);
  return (
    <div className="flex flex-col gap-6">
      <header><p className="tabular text-sm text-ink-3">{plant.code}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">{c.edit}: {plant.name}</h1></header>
      <PlantForm c={c} orgId={orgId} plantId={plant.id} initial={plant} cancelHref={`/app/${orgId}/plants/${plant.id}`} />
    </div>
  );
}
