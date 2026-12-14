'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const err = (e: { code?: string; message?: string }) => (e.code === '42501' ? 'forbidden' : e.message?.includes('last_owner') ? 'last_owner' : e.message?.includes('confirm') ? 'confirm' : 'generic');

export async function deleteMyAccount(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_my_account', { p_confirm: String(fd.get('confirm') ?? '') });
  if (error) redirect(`/app/account?e=${err(error)}`);
  await supabase.auth.signOut();
  redirect('/?signed_out=1');
}

export async function deleteCompany(fd: FormData) {
  const orgId = String(fd.get('orgId') ?? '');
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_organization', { p_org: orgId, p_confirm: String(fd.get('confirm') ?? '') });
  if (error) redirect(`/app/${orgId}/settings?de=${err(error)}#danger`);
  redirect('/app?new=1&deleted=1');
}

export async function setEmailNotify(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/sign-in?next=%2Fapp%2Faccount');
  const { error } = await supabase.from('profiles').update({ email_notify: fd.get('on') === '1' }).eq('id', user.id);
  redirect(error ? '/app/account?e=generic' : '/app/account?saved=mail#mail');
}
