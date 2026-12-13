import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthForm } from '@/components/auth/AuthForm';
import { getDict } from '@/lib/i18n';
import { currentUser } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safeNext';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.signIn };
}

export default async function SignIn({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(safeNext(sp.next));
  const { t } = await getDict();
  return <AuthShell t={t}><AuthForm mode="sign-in" t={t} sp={sp} /></AuthShell>;
}
