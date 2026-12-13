'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Removes the row (RLS: owner or uploader) and then the file. The file stays only if the row could not be removed.
export async function deleteAttachment(fd: FormData) {
  const orgId = String(fd.get('orgId') ?? ''); const id = String(fd.get('id') ?? ''); const back = String(fd.get('back') ?? '');
  const supabase = await createClient();
  const { data } = await supabase.from('attachments').delete().eq('id', id).eq('org_id', orgId).select('path');
  if (data?.[0]) await supabase.storage.from('attachments').remove([data[0].path]);
  revalidatePath(`/app/${orgId}`, 'layout');
  redirect(back.startsWith('/app/') ? back : `/app/${orgId}`);
}
