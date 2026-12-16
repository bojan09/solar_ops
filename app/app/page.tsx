import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDict, fill } from '@/lib/i18n';
import { currentUser } from '@/lib/supabase/server';
import { myCompanies } from '@/lib/data';
import { ArrowRight, Building2, Clock, Plus, Ticket } from 'lucide-react';
import { RoleBadge } from '@/components/RoleBadge';
import { SubmitButton } from '@/components/SubmitButton';
import { TopBar } from '@/components/shell/TopBar';
import { accountCopy } from '@/lib/copy/account';
import { createCompany, goToInvite } from './actions';

export const metadata: Metadata = { title: 'Companies' };

export default async function AppHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = (await currentUser())!;
  const { t, lang } = await getDict();
  const list = await myCompanies(user.id);
  const active = list.filter((c) => c.status === 'active');
  const pending = list.filter((c) => c.status === 'pending');
  // One company and nothing to decide: go straight in (a practice company from the Academy does not count).
  const real = active.filter((c) => !c.practice);
  if (real.length === 1 && sp.academy) redirect(`/app/${real[0].orgId}/academy#practice`);
  if (real.length === 1 && !pending.length && !sp.error && !sp.new) redirect(`/app/${real[0].orgId}`);
  const err = sp.error ? (t.errInvite[sp.error] ?? t.errGeneric) : '';
  return (
    <>
      <TopBar email={user.email} signOut={t.signOut} />
      <main id="main" className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:py-12">
        {err && <p className="error" role="alert">{err}</p>}
        {sp.deleted && <p className="ok" role="status">{accountCopy(lang).deleted}</p>}
        {pending.map((c) => (
          <div key={c.orgId} className="notice flex items-start gap-2" role="status"><Clock className="mt-0.5 size-4 shrink-0" aria-hidden /><span><b>{t.pendingTitle}</b> · {fill(t.pendingLead, { org: c.name })}</span></div>
        ))}
        {active.length > 0 ? (
          <section className="animate-rise">
            <h1 className="text-3xl font-semibold tracking-tight">{t.myCompanies}</h1>
            <p className="mt-1 text-ink-2">{t.companiesLead}</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {active.map((c) => (
                <li key={c.orgId}>
                  <Link href={`/app/${c.orgId}`} className="card card-hover group flex items-center gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Building2 className="size-5" aria-hidden /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.name}</span><span className="mt-1 flex flex-wrap gap-1.5"><RoleBadge role={c.role} label={t.roles[c.role]} />{c.practice && <span className="badge bg-sun-soft text-sun-strong">{t.practice}</span>}</span></span>
                    <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="animate-rise">
            <h1 className="text-3xl font-semibold tracking-tight">{t.noCompanyTitle}</h1>
            <p className="mt-2 max-w-2xl text-lg text-ink-2">{t.noCompanyLead}</p>
          </section>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <form action={createCompany} className="card flex flex-col gap-3 p-6">
            <span className="grid size-11 place-items-center rounded-xl bg-sun-soft text-sun-strong"><Plus className="size-5" aria-hidden /></span>
            <h2 className="text-lg font-semibold">{t.createCompany}</h2>
            <p className="text-sm text-ink-2">{t.youBecomeOwner}</p>
            <div><label className="label" htmlFor="name">{t.companyName}</label>
              <input className="input" id="name" name="name" minLength={2} maxLength={120} required placeholder="Сонце Енергија ДООЕЛ" autoComplete="organization" /></div>
            <SubmitButton pending={t.create}>{t.create}</SubmitButton>
          </form>
          <form action={goToInvite} className="card flex flex-col gap-3 p-6">
            <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Ticket className="size-5" aria-hidden /></span>
            <h2 className="text-lg font-semibold">{t.haveInvite}</h2>
            <p className="text-sm text-ink-2">{t.joinLead}</p>
            <div><label className="label" htmlFor="invite">{t.inviteCode}</label>
              <input className="input" id="invite" name="invite" required autoComplete="off" /></div>
            <SubmitButton pending={t.join} className="btn w-full">{t.join}</SubmitButton>
          </form>
        </div>
      </main>
    </>
  );
}
