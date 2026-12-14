import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Download, Mail, Trash2 } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { accountCopy } from '@/lib/copy/account';
import { createClient, currentUser } from '@/lib/supabase/server';
import { myCompanies } from '@/lib/data';
import { TopBar } from '@/components/shell/TopBar';
import { SubmitButton } from '@/components/SubmitButton';
import { deleteMyAccount, setEmailNotify } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: accountCopy(lang).account };
}

export default async function Account({ searchParams }: { searchParams: Promise<{ e?: string; saved?: string }> }) {
  const { e, saved } = await searchParams;
  const user = (await currentUser())!;
  const { t, lang } = await getDict();
  const c = accountCopy(lang);
  const companies = (await myCompanies(user.id)).filter((m) => m.status === 'active');
  const { data: prof } = await (await createClient()).from('profiles').select('email_notify').eq('id', user.id).maybeSingle();
  const mailOn = prof?.email_notify ?? true;
  return (
    <>
      <TopBar email={user.email} signOut={t.signOut} />
      <main id="main" className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:py-12">
        <Link href="/app?new=1" className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.back}</Link>
        <header><h1 className="text-3xl font-semibold tracking-tight">{c.account}</h1><p className="mt-1 text-ink-2">{c.accountLead}</p></header>
        {e && <p className="error" role="alert">{c.err[e] ?? c.err.generic}</p>}
        <section className="card grid gap-2 p-6 sm:grid-cols-[10rem_1fr]">
          <span className="text-sm text-ink-3">{c.email}</span><span className="font-medium">{user.email}</span>
          <span className="text-sm text-ink-3">{c.companies}</span><span>{companies.map((m) => `${m.name} (${t.roles[m.role]})`).join(', ') || '—'}</span>
        </section>
        <section id="mail" className="card flex flex-wrap items-center gap-4 p-6" aria-labelledby="mail-h">
          <div className="min-w-0 flex-1">
            <h2 id="mail-h" className="flex items-center gap-2 font-semibold"><Mail className="size-4" aria-hidden />{c.mail}<span className={`badge ${mailOn ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-ink-2'}`}>{mailOn ? c.mailOn : c.mailOff}</span></h2>
            <p className="text-sm text-ink-2">{c.mailLead}</p>
            {saved === 'mail' && <p className="mt-1 text-sm text-ok" role="status">{c.mailSaved}</p>}
          </div>
          <form action={setEmailNotify}>
            <input type="hidden" name="on" value={mailOn ? '0' : '1'} />
            <SubmitButton pending="…" className="btn">{mailOn ? c.mailTurnOff : c.mailTurnOn}</SubmitButton>
          </form>
        </section>
        <section className="card flex flex-wrap items-center gap-4 p-6">
          <div className="min-w-0 flex-1"><h2 className="font-semibold">{c.exportMine}</h2><p className="text-sm text-ink-2">{c.exportMineLead}</p></div>
          <a href="/app/account/export" className="btn" download><Download className="size-4" aria-hidden />{c.exportMine}</a>
        </section>
        <section className="card flex flex-col gap-4 border-danger/40 p-6" aria-labelledby="del-h">
          <div><h2 id="del-h" className="font-semibold text-danger">{c.deleteMine}</h2><p className="mt-1 text-sm text-ink-2">{c.deleteMineLead}</p></div>
          <form action={deleteMyAccount} className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1"><label className="label" htmlFor="acc-confirm">{c.typeEmail}</label><input id="acc-confirm" name="confirm" type="email" required autoComplete="off" className="input" /></div>
            <SubmitButton pending={c.saving} className="btn btn-danger"><Trash2 className="size-4" aria-hidden />{c.deleteForever}</SubmitButton>
          </form>
        </section>
      </main>
    </>
  );
}
