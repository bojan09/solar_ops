import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDict } from '@/lib/i18n';
import { plantsCopy } from '@/lib/copy/plants';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { PlantForm } from '@/components/plants/PlantForm';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: plantsCopy(lang).add };
}

export default async function NewPlant({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const { lang } = await getDict();
  const c = plantsCopy(lang);
  return (
    <div className="flex flex-col gap-6">
      <header><p className="text-sm text-ink-3">{c.title}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">{c.add}</h1></header>
      <PlantForm c={c} orgId={orgId} cancelHref={`/app/${orgId}/plants`} />
    </div>
  );
}
