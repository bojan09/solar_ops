import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Award, CheckCircle2, Circle, ClipboardCheck, Lock } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { academyCopy } from '@/lib/copy/academy';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { myPath } from '@/lib/academy';
import { fmtDate } from '@/lib/dates';
import { SubmitButton } from '@/components/SubmitButton';
import { issueCertificate } from '../actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: academyCopy(lang).title };
}

export default async function AcademyPath({ params, searchParams }: { params: Promise<{ orgId: string; pathId: string }>; searchParams: Promise<{ e?: string }> }) {
  const { orgId, pathId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = academyCopy(lang);
  const p = await myPath(orgId, user.id, me.role, lang, pathId);
  if (!p) notFound();
  const base = `/app/${orgId}/academy/${p.id}`;
  const d = fmtDate(lang);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href={`/app/${orgId}/academy`} className="inline-flex min-h-9 items-center gap-1.5 self-start text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.title}</Link>
      <header className="animate-rise flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{p.title}</h1>
        <p className="text-ink-2">{p.summary}</p>
        <span className="block h-2 overflow-hidden rounded-full bg-brand-soft" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.pct} aria-label={p.title}>
          <span className={`block h-full rounded-full ${p.done ? 'bg-ok' : 'bg-brand'}`} style={{ width: `${p.pct}%` }} />
        </span>
        <p className="text-sm text-ink-3">{fill(c.progress, { read: String(p.read), total: String(p.lessons) })}{!p.done && p.minutesLeft ? ` · ${fill(c.minutesLeft, { m: String(p.minutesLeft) })}` : ''}</p>
      </header>
      {sp.e && <p className="error" role="alert">{c.err[sp.e] ?? c.err.generic}</p>}

      {p.done && (
        <div className="card flex flex-col gap-3 border-ok/40 bg-ok-soft p-5 sm:flex-row sm:items-center">
          <Award className="size-8 shrink-0 text-ok" aria-hidden />
          <p className="flex-1 font-medium">{c.done}{p.certificate ? ` · ${c.certNo} ${p.certificate.number} · ${d(p.certificate.issuedAt)}` : ''}</p>
          {p.certificate
            ? <Link href={`/app/${orgId}/academy/certificate/${p.certificate.id}`} className="btn btn-primary">{c.viewCertificate}</Link>
            : <form action={issueCertificate}><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="pathId" value={p.id} /><SubmitButton pending="…" className="btn btn-primary">{c.getCertificate}</SubmitButton></form>}
        </div>
      )}

      <ol className="flex flex-col gap-4">
        {p.modules.map((m, i) => (
          <li key={m.id} className={`card p-5 ${m.open ? '' : 'border-dashed'}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-3">{fill(c.module, { n: String(i + 1) })}</p>
                <h2 className="mt-0.5 text-lg font-semibold">{m.title}</h2>
              </div>
              {m.done ? <CheckCircle2 className="size-6 shrink-0 text-ok" aria-label={c.done} /> : !m.open && <Lock className="size-5 shrink-0 text-ink-3" aria-label={c.locked} />}
            </div>
            {!m.open && <p className="mt-2 text-sm text-ink-3">{c.locked}</p>}
            <ul className="mt-3 flex flex-col">
              {m.lessons.map((l) => (
                <li key={l.id}>
                  {m.open ? (
                    <Link href={`${base}/lesson/${encodeURIComponent(l.id)}`} className="flex min-h-11 items-center gap-3 rounded-lg px-2 hover:bg-surface-2">
                      {l.done ? <CheckCircle2 className="size-4 shrink-0 text-ok" aria-label={c.read} /> : <Circle className="size-4 shrink-0 text-ink-3" aria-hidden />}
                      <span className="flex-1">{l.title}</span><span className="text-xs text-ink-3">{l.minutes} min</span>
                    </Link>
                  ) : (
                    <span className="flex min-h-11 items-center gap-3 px-2 text-ink-3"><Circle className="size-4 shrink-0" aria-hidden /><span className="flex-1">{l.title}</span><span className="text-xs">{l.minutes} min</span></span>
                  )}
                </li>
              ))}
              <li>
                {m.open ? (
                  <Link href={`${base}/test/${m.id}`} className="flex min-h-11 items-center gap-3 rounded-lg px-2 font-medium hover:bg-surface-2">
                    {m.passed ? <CheckCircle2 className="size-4 shrink-0 text-ok" aria-hidden /> : <ClipboardCheck className="size-4 shrink-0 text-brand" aria-hidden />}
                    <span className="flex-1">{c.test}</span>
                    <span className="text-xs text-ink-3">{m.passed && m.best ? fill(c.testPassed, { s: String(m.best.score), t: String(m.best.total) }) : m.best ? fill(c.testBest, { s: String(m.best.score), t: String(m.best.total) }) : m.read < m.lessons.length ? c.testLockedLessons : c.takeTest}</span>
                  </Link>
                ) : (
                  <span className="flex min-h-11 items-center gap-3 px-2 text-ink-3"><ClipboardCheck className="size-4 shrink-0" aria-hidden /><span className="flex-1">{c.test}</span></span>
                )}
              </li>
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
