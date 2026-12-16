import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { academyCopy } from '@/lib/copy/academy';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { myPath, questionsOf } from '@/lib/academy';
import { SubmitButton } from '@/components/SubmitButton';
import { submitTest } from '../../../actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: academyCopy(lang).test };
}

type SP = { e?: string; s?: string; t?: string; p?: string; w?: string; a?: string };

export default async function AcademyTest({ params, searchParams }: { params: Promise<{ orgId: string; pathId: string; moduleId: string }>; searchParams: Promise<SP> }) {
  const { orgId, pathId, moduleId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = academyCopy(lang);
  const path = await myPath(orgId, user.id, me.role, lang, pathId);
  const mi = path ? path.modules.findIndex((m) => m.id === moduleId) : -1;
  if (!path || mi < 0) notFound();
  const mod = path.modules[mi];
  const base = `/app/${orgId}/academy/${path.id}`;
  const back = <Link href={base} className="inline-flex min-h-9 items-center gap-1.5 self-start text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{path.title}</Link>;
  const head = (
    <div className="animate-rise">
      <p className="text-xs font-medium text-ink-3">{fill(c.module, { n: String(mi + 1) })} · {mod.title}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">{c.test}</h1>
    </div>
  );
  if (!mod.open || mod.read < mod.lessons.length) return (
    <div className="flex max-w-3xl flex-col gap-4">{back}{head}<p className="error" role="alert">{mod.open ? c.testLockedLessons : c.err.locked}</p></div>
  );

  const qs = await questionsOf(mod.id, lang);
  // A result just returned by the database (only what was right or wrong; the right options are never sent).
  const result = sp.s !== undefined && sp.t !== undefined && /^[01]*$/.test(sp.w ?? '') ? { s: Number(sp.s), t: Number(sp.t), passed: sp.p === '1', w: sp.w ?? '', a: (sp.a ?? '').split('.').map(Number) } : null;

  if (result) return (
    <div className="flex max-w-3xl flex-col gap-6">
      {back}{head}
      <div role="status" className={`card flex items-start gap-3 p-5 ${result.passed ? 'bg-ok-soft' : 'bg-danger-soft'}`}>
        {result.passed ? <CheckCircle2 className="size-6 shrink-0 text-ok" aria-hidden /> : <XCircle className="size-6 shrink-0 text-danger" aria-hidden />}
        <p className="font-medium">{fill(result.passed ? c.resultPass : c.resultFail, { s: String(result.s), t: String(result.t), p: String(mod.passPct) })}</p>
      </div>
      <ol className="flex flex-col gap-3">
        {qs.map((q, i) => {
          const ok = result.w[i] === '1';
          const pick = q.options[result.a[i]];
          return (
            <li key={q.id} className="card flex items-start gap-3 p-4">
              {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-label={c.right} /> : <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-label={c.wrong} />}
              <div><p className="font-medium">{i + 1}. {q.q}</p>{pick && <p className="mt-1 text-sm text-ink-2">{pick}</p>}</div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Link href={base} className={result.passed ? 'btn btn-primary' : 'btn'}>{c.backToPath}</Link>
        {!result.passed && <Link href={`${base}/test/${mod.id}`} className="btn btn-primary">{c.retake}</Link>}
      </div>
    </div>
  );

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {back}{head}
      <p className="-mt-3 text-ink-2">{fill(c.testLead, { n: String(qs.length), p: String(mod.passPct) })}{mod.passed && mod.best ? ` · ${fill(c.testPassed, { s: String(mod.best.score), t: String(mod.best.total) })}` : ''}</p>
      {sp.e && <p className="error" role="alert">{sp.e === 'answer' ? c.answerAll : c.err[sp.e] ?? c.err.generic}</p>}
      <form action={submitTest} className="flex flex-col gap-4">
        <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="pathId" value={path.id} />
        <input type="hidden" name="moduleId" value={mod.id} /><input type="hidden" name="n" value={qs.length} />
        {qs.map((q, i) => (
          <fieldset key={q.id} className="card flex flex-col gap-2 p-5">
            <legend className="sr-only">{i + 1}. {q.q}</legend>
            <p aria-hidden className="mb-1 font-medium">{i + 1}. {q.q}</p>
            {q.options.map((o, j) => (
              <label key={j} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 hover:bg-surface-2 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                <input type="radio" name={`q${i}`} value={j} required className="size-4 accent-[var(--brand)]" />
                <span>{o}</span>
              </label>
            ))}
          </fieldset>
        ))}
        <SubmitButton pending="…" className="btn btn-primary self-start">{c.submit}</SubmitButton>
      </form>
    </div>
  );
}
