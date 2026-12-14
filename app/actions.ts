'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function setLang(formData: FormData) {
  const lang = formData.get('lang') === 'en' ? 'en' : 'mk';
  (await cookies()).set('lang', lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  // Signed in: notifications are written in this language too.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) await supabase.from('profiles').update({ lang }).eq('id', data.claims.sub);
  revalidatePath('/', 'layout');
}
