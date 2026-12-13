import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Ticket } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { SubmitButton } from '@/components/SubmitButton';
import { getDict } from '@/lib/i18n';
import { currentUser } from '@/lib/supabase/server';
import { acceptInvite } from '@/app/app/actions';

export const metadata: Metadata = { title: 'Invitation' };

// Opened from the QR code or the invitation link. Accepting is an explicit button press (no action on page load).
// Signed-out visitors are usually new technicians, so they go to sign-up (which links to sign-in).
export default async function Join({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await params;
  const sp = await searchParams;
  const user = await currentUser();
  if (!user) redirect(`/sign-up?next=${encodeURIComponent(`/join/${token}`)}`);
  const { t } = await getDict();
  return (
    <AuthShell t={t}>
      <section aria-labelledby="join-h">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Ticket className="size-6" aria-hidden /></span>
        <h1 id="join-h" className="mt-5 text-3xl font-semibold tracking-tight">{t.joinTitle}</h1>
        <p className="mt-2 text-ink-2">{t.joinLead}</p>
        {sp.error && <p className="error mt-5" role="alert">{t.errInvite[sp.error] ?? t.errGeneric}</p>}
        <form action={acceptInvite} className="mt-6"><input type="hidden" name="token" value={token} /><SubmitButton pending={t.accept} className="btn btn-primary btn-lg w-full">{t.accept}</SubmitButton></form>
        <p className="mt-4 text-sm text-ink-3">{user.email}</p>
      </section>
    </AuthShell>
  );
}
