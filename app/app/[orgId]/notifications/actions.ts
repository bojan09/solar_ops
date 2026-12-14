'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Own rows only (RLS); read_at is the only writable column.
export async function markAllRead(fd: FormData) {
  const orgId = String(fd.get('orgId') ?? '');
  const supabase = await createClient();
  await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('org_id', orgId).is('read_at', null);
  revalidatePath(`/app/${orgId}`, 'layout');
  redirect(`/app/${orgId}/notifications`);
}
