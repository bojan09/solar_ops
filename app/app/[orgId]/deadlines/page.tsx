import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarClock, Check, ShieldCheck, Trash2, Undo2 } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { fill } from '@/lib/fill';
import { DEADLINE_KINDS, productionCopy } from '@/lib/copy/production';
import { currentUser } from '@/lib/supabase/server';
import { deadlinesOf, membershipIn, plantsOf, warrantiesOf } from '@/lib/data';
import { fmtDate, todayIso } from '@/lib/dates';
import { SubmitButton } from '@/components/SubmitButton';
import { createDeadline, deleteDeadline, setDeadlineDone } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: productionCopy(lang).dlTitle };
}

const WINDOWS = ['overdue', 'd30', 'd90', 'later'] as const;
const daysLeft = (date: string, today: string) => Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
const windowOf = (d: number) => (d < 0 ? 'overdue' : d <= 30 ? 'd30' : d <= 90 ? 'd90' : 'later');
const TONE: Record<string, string> = { overdue: 'text-danger', d30: 'text-warn', d90: 'text-ink-2', later: 'text-ink-3' };

type Item = { key: string; id?: string; kind: string; title: string; due: string; plant: string | null; notes?: string | null; units?: number; done?: string | null };

export default async function Deadlines({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = productionCopy(lang);
  const isOwner = me.role === 'owner';
  const today = todayIso();
  const showDone = sp.all === '1';
  const [rows, warranties, plants] = await Promise.all([deadlinesOf(orgId, showDone), warrantiesOf(orgId), plantsOf(orgId)]);
  const plantCode = new Map(plants.map((p) => [p.id, p.code]));
  const items: Item[] = [
    ...rows.filter((r) => !r.done_at).map((r) => ({ key: r.id, id: r.id, kind: r.kind, title: r.title, due: r.due_date, plant: r.plants?.code ?? null, notes: r.notes })),
    ...warranties.map((w, i) => ({ key: `w${i}`, kind: 'warranty', title: w.model, due: w.due_date, plant: w.plant_id ? plantCode.get(w.plant_id) ?? null : null, units: w.units })),
  ].sort((a, b) => a.due.localeCompare(b.due));
  const done = rows.filter((r) => r.done_at);
  const date = fmtDate(lang);
  const rel = (d: number) => (d === 0 ? c.dlToday : d > 0 ? fill(c.dlDaysLeft, { n: String(d) }) : fill(c.dlDaysAgo, { n: String(-d) }));
  const hidden = (id: string) => <><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="id" value={id} /></>;

  return (
    <div className="flex flex-col gap-6">
      <header className="max-w-2xl"><h1 className="text-3xl font-semibold tracking-tight">{c.dlTitle}</h1><p className="mt-1 text-ink-2">{c.dlLead}</p></header>
      {sp.dk && c.dlDoneMsg[sp.dk] && <p className="ok" role="status">{c.dlDoneMsg[sp.dk]}</p>}
      {sp.de && <p className="error" role="alert">{c.dlErr[sp.de] ?? c.dlErr.generic}</p>}

      {isOwner && (
        <details className="card p-0" open={!!sp.de || (!items.length && !done.length)}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-6 font-semibold text-brand [&::-webkit-details-marker]:hidden"><CalendarClock className="mr-2 size-4" aria-hidden />{c.dlAdd}</summary>
          <form action={createDeadline} className="grid gap-4 border-t border-line p-6 sm:grid-cols-2">
            <input type="hidden" name="orgId" value={orgId} />
            <div><label className="label" htmlFor="dl-kind">{c.dlKind}</label><select id="dl-kind" name="kind" className="input">{DEADLINE_KINDS.map((k) => <option key={k} value={k}>{c.kinds[k]}</option>)}</select></div>
            <div><label className="label" htmlFor="dl-plant">{c.dlPlant}</label><select id="dl-plant" name="plantId" className="input"><option value="">{c.dlAllPlants}</option>{plants.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></div>
            <div><label className="label" htmlFor="dl-title">{c.dlTitleField}</label><input id="dl-title" name="title" required minLength={2} maxLength={160} className="input" /></div>
            <div><label className="label" htmlFor="dl-due">{c.dlDue}</label><input id="dl-due" name="due" type="date" required className="input tabular" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="dl-notes">{c.dlNotes}</label><textarea id="dl-notes" name="notes" rows={2} maxLength={2000} className="input" /></div>
            <div className="flex justify-end sm:col-span-2"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
          </form>
        </details>
      )}

      {items.length ? WINDOWS.map((w) => {
        const list = items.filter((i) => windowOf(daysLeft(i.due, today)) === w);
        if (!list.length) return null;
        return (
          <section key={w} aria-labelledby={`dl-${w}`} className="flex flex-col gap-2">
            <h2 id={`dl-${w}`} className={`text-sm font-semibold uppercase tracking-wide ${TONE[w]}`}>{c.windows[w]} <span className="tabular text-ink-3">· {list.length}</span></h2>
            <ul className="card divide-y divide-line overflow-hidden p-0">
              {list.map((i) => {
                const d = daysLeft(i.due, today);
                return (
                  <li key={i.key} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${i.kind === 'warranty' ? 'bg-surface-2 text-ink-2' : 'bg-brand-soft text-brand'}`}>{i.kind === 'warranty' ? <ShieldCheck className="size-4" aria-hidden /> : <CalendarClock className="size-4" aria-hidden />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{i.title}</span>
                      <span className="flex flex-wrap gap-x-3 text-xs text-ink-3">
                        <span>{c.kinds[i.kind]}</span>{i.plant && <span>{i.plant}</span>}{i.units ? <span>{fill(c.dlUnits, { n: String(i.units) })}</span> : null}{i.notes && <span className="truncate">{i.notes}</span>}
                      </span>
                    </span>
                    <span className="text-right text-sm"><span className="tabular block">{date(i.due)}</span><span className={`text-xs ${TONE[w]}`}>{rel(d)}</span></span>
                    {isOwner && i.id && (
                      <span className="flex gap-1">
                        <form action={setDeadlineDone}>{hidden(i.id)}<input type="hidden" name="done" value="1" /><button className="btn min-h-9 px-2 py-1 text-sm" type="submit"><Check className="size-4" aria-hidden />{c.dlDone}</button></form>
                        <form action={deleteDeadline}>{hidden(i.id)}<button className="btn min-h-9 px-2 py-1 text-danger" type="submit" aria-label={`${c.dlDelete}: ${i.title}`}><Trash2 className="size-4" aria-hidden /></button></form>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      }) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-ok-soft text-ok"><CalendarClock className="size-6" aria-hidden /></span>
          <p className="font-semibold">{c.dlNone}</p><p className="max-w-md text-sm text-ink-2">{c.dlNoneLead}</p>
        </div>
      )}

      {showDone ? done.length > 0 && (
        <section aria-labelledby="dl-done" className="flex flex-col gap-2">
          <h2 id="dl-done" className="text-sm font-semibold uppercase tracking-wide text-ink-3">{c.dlDoneList}</h2>
          <ul className="card divide-y divide-line overflow-hidden p-0">
            {done.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-5 py-3 text-ink-2">
                <span className="min-w-0 flex-1 line-through">{r.title}</span><span className="tabular text-sm">{date(r.due_date)}</span>
                {isOwner && <form action={setDeadlineDone}>{hidden(r.id)}<input type="hidden" name="done" value="0" /><input type="hidden" name="all" value="1" /><button className="btn min-h-9 px-2 py-1 text-sm" type="submit"><Undo2 className="size-4" aria-hidden />{c.dlUndo}</button></form>}
              </li>
            ))}
          </ul>
        </section>
      ) : <Link href="?all=1" className="w-fit text-sm text-brand hover:underline">{c.dlShowDone}</Link>}
    </div>
  );
}
