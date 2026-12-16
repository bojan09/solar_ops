import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, CalendarClock, CheckCircle2, ChevronRight, Circle, FlaskConical, GraduationCap, X } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { academyCopy } from '@/lib/copy/academy';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, teamOf } from '@/lib/data';
import { EXERCISES, EXERCISE_PATH, academyPaths, myAcademy, practiceStatus, teamAcademy, type PathView } from '@/lib/academy';
import { fmtDate, todayIso } from '@/lib/dates';
import { SubmitButton } from '@/components/SubmitButton';
import { assignPath, practiceDelete, practiceStart, unassignPath } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: academyCopy(lang).title };
}

function Bar({ pct, label }: { pct: number; label: string }) {
  return (
    <span className="block h-2 overflow-hidden rounded-full bg-brand-soft" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span className={`block h-full rounded-full ${pct >= 100 ? 'bg-ok' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

export default async function Academy({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { t, lang } = await getDict();
  const c = academyCopy(lang);
  const owner = me.role === 'owner';
  const base = `/app/${orgId}/academy`;
  const d = fmtDate(lang); const today = todayIso();
  const exercises = EXERCISES[me.role];
  const [paths, practice] = await Promise.all([myAcademy(orgId, user.id, me.role, lang), exercises.length ? practiceStatus() : null]);
  const team = owner ? await (async () => {
    const members = (await teamOf(orgId)).filter((m) => m.status === 'active' && m.userId !== user.id)
      .map((m) => ({ userId: m.userId, role: m.role, name: m.name || m.email || '—' }));
    return { rows: await teamAcademy(orgId, lang, members), members, all: await academyPaths(lang) };
  })() : null;

  const card = (p: PathView) => {
    const firstOpen = p.modules.find((m) => m.open && !m.done);
    const nextLesson = firstOpen?.lessons.find((l) => !l.done);
    const cta = p.done ? (p.certificate ? c.viewCertificate : c.getCertificate) : p.read || p.pct ? c.resume : c.start;
    return (
      <li key={p.id}>
        <Link href={nextLesson ? `${base}/${p.id}/lesson/${encodeURIComponent(nextLesson.id)}` : `${base}/${p.id}`} className="card card-hover group flex h-full flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><GraduationCap className="size-5" aria-hidden /></span>
            <span className="flex flex-wrap justify-end gap-1.5">
              {p.mine && <span className="badge bg-surface-2 text-ink-2">{c.yours}</span>}
              {p.assigned && <span className="badge bg-sun-soft text-sun-strong">{c.assigned}</span>}
              {p.done && <span className="badge bg-ok-soft text-ok"><Award className="size-3" aria-hidden />{c.done}</span>}
            </span>
          </div>
          <div><h3 className="text-lg font-semibold">{p.title}</h3><p className="mt-1 text-sm text-ink-2">{p.summary}</p></div>
          <div className="mt-auto flex flex-col gap-2">
            <Bar pct={p.pct} label={p.title} />
            <p className="flex flex-wrap justify-between gap-2 text-xs text-ink-3">
              <span>{fill(c.progress, { read: String(p.read), total: String(p.lessons) })}{!p.done && p.minutesLeft ? ` · ${fill(c.minutesLeft, { m: String(p.minutesLeft) })}` : ''}</span>
              {p.due && !p.done && <span className={`inline-flex items-center gap-1 ${p.due < today ? 'font-semibold text-danger' : ''}`}><CalendarClock className="size-3" aria-hidden />{fill(p.due < today ? c.overdue : c.due, { d: d(p.due) })}</span>}
            </p>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand">{cta}<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </div>
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="animate-rise"><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 max-w-2xl text-ink-2">{c.lead}</p></header>
      {sp.e && <p className="error" role="alert">{c.err[sp.e] ?? c.err.generic}</p>}
      {sp.ok && <p className="ok" role="status">{({ assigned: c.assignedOk, unassigned: c.unassignedOk, practice: c.practiceOk, practice_deleted: c.practiceDeleted } as Record<string, string>)[sp.ok] ?? ''}</p>}

      <section aria-labelledby="my-h" className="flex flex-col gap-3">
        <h2 id="my-h" className="text-xl font-semibold">{c.myPaths}</h2>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{paths.map(card)}</ul>
      </section>

      {exercises.length > 0 && (
        <section id="practice" aria-labelledby="practice-h" className="flex scroll-mt-20 flex-col gap-4">
          <div><h2 id="practice-h" className="text-xl font-semibold">{c.practice}</h2><p className="max-w-2xl text-sm text-ink-2">{c.practiceLead}</p></div>
          {!practice ? (
            <form action={practiceStart} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
              <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="lang" value={lang} />
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sun-soft text-sun-strong"><FlaskConical className="size-5" aria-hidden /></span>
              <p className="flex-1 text-sm text-ink-2">{c.practiceNote}</p>
              <SubmitButton pending="…" className="btn btn-primary">{c.practiceCreate}</SubmitButton>
            </form>
          ) : (
            <div className="card flex flex-col gap-4 p-5">
              <ul className="flex flex-col divide-y divide-line">
                {exercises.map((x) => {
                  const done = !!practice.done[x];
                  const [title, body] = c.ex[x];
                  return (
                    <li key={x} className="flex items-center gap-3 py-3">
                      {done ? <CheckCircle2 className="size-5 shrink-0 text-ok" aria-label={c.done} /> : <Circle className="size-5 shrink-0 text-ink-3" aria-hidden />}
                      <span className="min-w-0 flex-1"><span className={`block font-medium ${done ? 'text-ink-2 line-through decoration-ink-3' : ''}`}>{title}</span><span className="block text-sm text-ink-3">{body}</span></span>
                      {!done && <Link href={`/app/${practice.org}${EXERCISE_PATH[x]}`} className="btn btn-sm">{c.doIt}</Link>}
                    </li>
                  );
                })}
              </ul>
              {exercises.every((x) => practice.done[x]) && <p className="ok" role="status">{c.exercisesDone}</p>}
              <div className="flex flex-wrap items-center gap-3">
                {practice.org !== orgId && <Link href={`/app/${practice.org}`} className="btn btn-primary">{c.practiceOpen}</Link>}
                <form action={practiceDelete}><input type="hidden" name="orgId" value={orgId} /><SubmitButton pending="…" className="btn btn-danger">{c.practiceDelete}</SubmitButton></form>
                <span className="text-xs text-ink-3">{c.practiceNote}</span>
              </div>
            </div>
          )}
        </section>
      )}

      {team && (
        <section id="team" aria-labelledby="team-h" className="flex scroll-mt-20 flex-col gap-4">
          <div><h2 id="team-h" className="text-xl font-semibold">{c.team}</h2><p className="text-sm text-ink-2">{c.teamLead}</p></div>
          {team.rows.length > 0 && (
            <ul className="card divide-y divide-line p-0">
              {team.rows.map((m) => (
                <li key={m.userId} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 sm:w-56"><p className="truncate font-medium">{m.name}</p><p className="text-xs text-ink-3">{t.roles[m.role]}</p></div>
                  <ul className="flex min-w-0 flex-1 flex-col gap-3">
                    {m.paths.length ? m.paths.map((p) => (
                      <li key={p.id} className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-medium">{p.title}{p.assigned && <span className="ml-2 text-xs text-ink-3">{c.assigned}{p.due ? ` · ${fill(p.due < today && !p.done ? c.overdue : c.due, { d: d(p.due) })}` : ''}</span>}</span>
                          <span className="flex items-center gap-2 text-xs text-ink-2">
                            {p.certificate ? <span className="inline-flex items-center gap-1 font-semibold text-ok"><Award className="size-3.5" aria-hidden />{p.certificate.number}</span> : `${p.pct}%`}
                            {p.assigned && (
                              <form action={unassignPath}>
                                <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="userId" value={m.userId} /><input type="hidden" name="pathId" value={p.id} />
                                <button type="submit" className="grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-danger" aria-label={`${c.unassign}: ${p.title}`} title={c.unassign}><X className="size-3.5" aria-hidden /></button>
                              </form>
                            )}
                          </span>
                        </div>
                        <Bar pct={p.pct} label={`${m.name}: ${p.title}`} />
                      </li>
                    )) : <li className="text-sm text-ink-3">{c.noPath}</li>}
                  </ul>
                </li>
              ))}
            </ul>
          )}
          {team.members.length > 0 && (
            <form action={assignPath} className="card grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
              <input type="hidden" name="orgId" value={orgId} />
              <div><label className="label" htmlFor="as-user">{c.person}</label>
                <select id="as-user" name="userId" className="input" required>{team.members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}</select></div>
              <div><label className="label" htmlFor="as-path">{c.path}</label>
                <select id="as-path" name="pathId" className="input" required>{team.all.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
              <div><label className="label" htmlFor="as-due">{c.dueOpt}</label><input id="as-due" name="due" type="date" min={today} className="input" /></div>
              <SubmitButton pending="…" className="btn btn-primary">{c.assignBtn}</SubmitButton>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
