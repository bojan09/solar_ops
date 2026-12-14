'use server';
// Deadlines: Owner-only writes through RLS (deadlines_* policies); errors come back as ?de=<key>, success as ?dk=<key>.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { UUID } from '@/lib/equipment';
import { DEADLINE_KINDS } from '@/lib/copy/production';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const go = (url: string, q: string): never => redirect(`${url}${url.includes('?') ? '&' : '?'}${q}`);
const err = (e: { code?: string } | null) => (e?.code === '42501' ? 'forbidden' : 'generic');

export async function createDeadline(fd: FormData) {
  const orgId = s(fd, 'orgId'); const url = `/app/${orgId}/deadlines`;
  const title = s(fd, 'title'); const due = s(fd, 'due'); const kind = s(fd, 'kind');
  if (title.length < 2 || title.length > 160) go(url, 'de=title');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) go(url, 'de=due');
  const supabase = await createClient();
  const { error } = await supabase.from('deadlines').insert({
    org_id: orgId, plant_id: UUID.test(s(fd, 'plantId')) ? s(fd, 'plantId') : null,
    kind: (DEADLINE_KINDS as readonly string[]).includes(kind) ? kind : 'other', title, due_date: due, notes: s(fd, 'notes').slice(0, 2000) || null,
  });
  if (error) go(url, `de=${err(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'dk=created');
}

export async function setDeadlineDone(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'id'); const url = `/app/${orgId}/deadlines${s(fd, 'all') ? '?all=1' : ''}`;
  if (!UUID.test(id)) go(url, 'de=generic');
  const supabase = await createClient();
  const { error } = await supabase.from('deadlines').update({ done_at: s(fd, 'done') === '1' ? new Date().toISOString() : null }).eq('id', id).eq('org_id', orgId);
  if (error) go(url, `de=${err(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'dk=updated');
}

export async function deleteDeadline(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'id'); const url = `/app/${orgId}/deadlines`;
  if (!UUID.test(id)) go(url, 'de=generic');
  const supabase = await createClient();
  const { error } = await supabase.from('deadlines').delete().eq('id', id).eq('org_id', orgId);
  if (error) go(url, `de=${err(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'dk=deleted');
}
