'use server';
// Plant writes. The database is the authority (RLS: Owner only; constraints: code format, unique code, ranges);
// these actions validate first for friendly messages and map database errors to the same message keys.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { parsePlantForm, type PlantErrors, type PlantInput } from '@/lib/plants';

export type PlantFormState = { errors: PlantErrors; values: Partial<PlantInput> | null; seq: number };

const UUID = /^[0-9a-f-]{36}$/i;

function dbError(e: { code?: string } | null): PlantErrors {
  if (!e) return {};
  if (e.code === '23505') return { code: 'duplicate' };
  if (e.code === '42501' || e.code === 'PGRST116') return { form: 'forbidden' };
  if (e.code === '23514' || e.code === '22P02') return { form: 'generic' };
  return { form: 'generic' };
}

export async function savePlant(prev: PlantFormState, fd: FormData): Promise<PlantFormState> {
  const orgId = String(fd.get('orgId') ?? '');
  const plantId = String(fd.get('plantId') ?? '');
  if (!UUID.test(orgId) || (plantId && !UUID.test(plantId))) return { errors: { form: 'generic' }, values: null, seq: prev.seq + 1 };
  const { value, errors } = parsePlantForm(fd);
  if (Object.keys(errors).length) return { errors, values: value, seq: prev.seq + 1 };

  const supabase = await createClient();
  let id = plantId;
  if (plantId) {
    const { data, error } = await supabase.from('plants').update(value).eq('id', plantId).eq('org_id', orgId).select('id');
    if (error) return { errors: dbError(error), values: value, seq: prev.seq + 1 };
    if (!data?.length) return { errors: { form: 'forbidden' }, values: value, seq: prev.seq + 1 };
  } else {
    const { data, error } = await supabase.from('plants').insert({ ...value, org_id: orgId }).select('id').single();
    if (error || !data) return { errors: dbError(error), values: value, seq: prev.seq + 1 };
    id = data.id;
  }
  revalidatePath(`/app/${orgId}/plants`);
  redirect(`/app/${orgId}/plants/${id}?${plantId ? 'saved' : 'created'}=1`);
}

export async function deletePlant(fd: FormData) {
  const orgId = String(fd.get('orgId') ?? '');
  const plantId = String(fd.get('plantId') ?? '');
  const confirm = String(fd.get('confirm') ?? '').trim().toUpperCase();
  if (!UUID.test(orgId) || !UUID.test(plantId)) redirect(`/app/${orgId}/plants`);
  const supabase = await createClient();
  const { data: plant } = await supabase.from('plants').select('code').eq('id', plantId).eq('org_id', orgId).maybeSingle();
  if (!plant) redirect(`/app/${orgId}/plants`);
  if (confirm !== plant.code) redirect(`/app/${orgId}/plants/${plantId}?error=confirm#delete`);
  const { data, error } = await supabase.from('plants').delete().eq('id', plantId).eq('org_id', orgId).select('id');
  if (error) redirect(`/app/${orgId}/plants/${plantId}?error=${error.code === '23503' ? 'inUse' : 'generic'}#delete`);
  if (!data?.length) redirect(`/app/${orgId}/plants/${plantId}?error=forbidden#delete`);
  revalidatePath(`/app/${orgId}/plants`);
  redirect(`/app/${orgId}/plants?deleted=1`);
}
