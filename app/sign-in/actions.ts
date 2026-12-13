'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safeNext';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
// The form posts back to the page it came from (sign-in or sign-up), so errors and the code step stay there.
const back = (v: FormDataEntryValue | null) => (v === 'sign-up' ? '/sign-up' : '/sign-in');

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// Sends a sign-in email (link, and a 6-digit code when the email template includes {{ .Token }}).
export async function sendEmailLink(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const next = safeNext(formData.get('next'));
  const page = back(formData.get('from'));
  if (!EMAIL.test(email)) redirect(`${page}?${q({ next, email, error: 'email' })}`);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true } });
  if (error) redirect(`${page}?${q({ next, email, error: error.status === 429 ? 'rate' : 'send' })}`);
  redirect(`${page}?${q({ next, email, sent: '1' })}`);
}

// The code from the email: works when the link would open in another browser (in-app browsers).
export async function verifyCode(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const token = String(formData.get('code') ?? '').replace(/\s/g, '');
  const next = safeNext(formData.get('next'));
  const page = back(formData.get('from'));
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) redirect(`${page}?${q({ next, email, sent: '1', error: 'code' })}`);
  redirect(next);
}
