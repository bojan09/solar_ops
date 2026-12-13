'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { UUID } from '@/lib/equipment';

const KINDS = ['dso', 'emergency', 'insurer', 'landowner', 'security', 'cleaning', 'service', 'supplier', 'authority', 'other'];
const PHONE = /^\+?[0-9][0-9 ()/-]{2,19}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export async function saveContact(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'contactId');
  const back = s(fd, 'back').startsWith('/app/') ? s(fd, 'back').split('#')[0] : `/app/${orgId}/contacts`;
  const go = (q: string): never => redirect(`${back}${back.includes('?') ? '&' : '?'}${q}`);
  if (!UUID.test(orgId)) redirect('/app');
  const name = s(fd, 'name'); const phone = s(fd, 'phone'); const phone2 = s(fd, 'phone2'); const email = s(fd, 'email').toLowerCase();
  if (name.length < 2 || name.length > 120) go('ce=name');
  if (!phone && !email) go('ce=contact');
  if ((phone && !PHONE.test(phone)) || (phone2 && !PHONE.test(phone2))) go('ce=phone');
  if (email && (!EMAIL.test(email) || email.length > 200)) go('ce=email');
  const plantIds = s(fd, 'scope') === 'some' ? fd.getAll('plant_ids').map(String).filter((x) => UUID.test(x)) : [];
  const row = {
    kind: KINDS.includes(s(fd, 'kind')) ? s(fd, 'kind') : 'other', name, organisation: s(fd, 'organisation').slice(0, 120) || null,
    phone: phone || null, phone2: phone2 || null, email: email || null, notes: s(fd, 'notes').slice(0, 2000) || null,
    emergency: fd.get('emergency') === '1', plant_ids: plantIds,
  };
  const supabase = await createClient();
  const { data, error } = UUID.test(id)
    ? await supabase.from('contacts').update(row).eq('id', id).eq('org_id', orgId).select('id')
    : await supabase.from('contacts').insert({ ...row, org_id: orgId }).select('id');
  if (error || !data?.length) go(`ce=${error?.code === '42501' || !data?.length ? 'forbidden' : 'generic'}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(`cok=${UUID.test(id) ? 'saved' : 'created'}`);
}

export async function archiveContact(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'contactId');
  const supabase = await createClient();
  await supabase.from('contacts').update({ archived_at: new Date().toISOString() }).eq('id', id).eq('org_id', orgId);
  revalidatePath(`/app/${orgId}`, 'layout');
  redirect(`/app/${orgId}/contacts?cok=archived`);
}
