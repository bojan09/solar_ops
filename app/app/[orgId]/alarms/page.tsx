import type { Metadata } from 'next';
import Link from 'next/link';
import { BellRing, ChevronLeft, ChevronRight, Link2, MapPin, TriangleAlert, Upload } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { fill } from '@/lib/fill';
import { ALARM_TONE, alarmsCopy } from '@/lib/copy/alarms';
import { currentUser } from '@/lib/supabase/server';
import { ALARM_PAGE, alarmCounts, alarmsOf, devicePositions, membershipIn, plantsOf } from '@/lib/data';
import { fmtDateTime } from '@/lib/dates';
import { ALARM_SEVERITIES } from '@/lib/alarms';
import { assignAlarm, reviewAlarm } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: alarmsCopy(lang).title };
}

const VIEWS = ['review', 'active', 'cleared', 'all'] as const;

export default async function Alarms({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = alarmsCopy(lang);
  const isOwner = me.role === 'owner';
  const canFault = me.role !== 'viewer';
  const view = (VIEWS as readonly string[]).includes(sp.v ?? '') ? sp.v! : 'review';
  const sev = (ALARM_SEVERITIES as readonly string[]).includes(sp.sev ?? '') ? sp.sev! : '';
  const plants = await plantsOf(orgId);
  const plant = plants.some((p) => p.id === sp.plant) ? sp.plant! : '';
  const page = Math.max(1, Number(sp.p) || 1);
  const [{ rows, total }, counts] = await Promise.all([alarmsOf(orgId, { view, severity: sev || undefined, plant: plant || undefined, page }), alarmCounts(orgId)]);
  const unmatchedPlants = [...new Set(rows.filter((a) => !a.position_id && a.status === 'review').map((a) => a.plant_id))];
  const devices = isOwner ? await devicePositions(unmatchedPlants) : [];
  const pages = Math.max(1, Math.ceil(total / ALARM_PAGE));
  const base = `/app/${orgId}/alarms`;
  const q = (over: Record<string, string | number>) => {
    const u = new URLSearchParams(Object.entries({ v: view, sev, plant, ...over }).filter(([k, v]) => v !== '' && !(k === 'p' && Number(v) === 1)).map(([k, v]) => [k, String(v)]));
    return `${base}${u.size ? `?${u}` : ''}`;
  };
  const here = q({ p: page });
  const dt = fmtDateTime(lang);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></div>
        {isOwner && plants.length > 0 && <Link href={`${base}/import`} className="btn btn-primary"><Upload className="size-4" aria-hidden />{c.import}</Link>}
      </header>
      {sp.ak && c.done[sp.ak] && <p className="ok" role="status">{c.done[sp.ak]}</p>}
      {sp.ae && <p className="error" role="alert">{c.err[sp.ae] ?? c.err.generic}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1" aria-label={c.title}>
          {VIEWS.map((k) => (
            <Link key={k} href={q({ v: k, p: 1 })} aria-current={view === k ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium ${view === k ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-2'}`}>
              {c.views[k]}<span className="tabular rounded-full bg-surface-2 px-1.5 text-xs text-ink-3">{counts[k]}</span>
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap gap-2" action={base}>
          <input type="hidden" name="v" value={view} />
          <select name="sev" defaultValue={sev} className="input min-h-9 w-auto py-1 text-sm" aria-label={c.fields.severity}>
            <option value="">{c.allSeverities}</option>{ALARM_SEVERITIES.map((s) => <option key={s} value={s}>{c.severities[s]}</option>)}
          </select>
          {plants.length > 1 && (
            <select name="plant" defaultValue={plant} className="input min-h-9 w-auto py-1 text-sm" aria-label={c.plant}>
              <option value="">{c.allPlants}</option>{plants.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
            </select>
          )}
          <button className="btn min-h-9 py-1 text-sm" type="submit">OK</button>
        </form>
      </div>

      {rows.length ? (
        <ul className="card divide-y divide-line overflow-hidden p-0" id="alarms">
          {rows.map((a) => {
            const unmatched = !a.position_id;
            const plantDevices = devices.filter((d) => d.plant_id === a.plant_id);
            return (
              <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`badge ${ALARM_TONE[a.severity]}`}>{c.severities[a.severity]}</span>
                    {a.cleared_at ? <span className="text-xs text-ink-3">{c.fields.cleared_at} {dt(a.cleared_at)}</span> : <span className="badge bg-danger-soft text-danger">{c.activeNow}</span>}
                    {a.status === 'fault' && a.fault_id && <Link href={`/app/${orgId}/faults/${a.fault_id}`} className="badge bg-brand-soft text-brand-ink underline-offset-2 hover:underline">{a.faults?.number ?? '→'}</Link>}
                    {a.status === 'dismissed' && <span className="badge bg-surface-2 text-ink-3" title={a.dismiss_reason ?? ''}>{c.statusDismissed}</span>}
                    {a.status === 'review' && <span className="badge bg-warn-soft text-warn">{unmatched ? c.statusUnmatched : c.statusReview}</span>}
                  </div>
                  <p className="mt-1 font-medium">{a.code && <span className="tabular mr-1 text-sm text-ink-3">{a.code} ·</span>}{a.name}</p>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{a.plants?.code}{a.positions ? ` · ${a.positions.code}` : a.device ? ` · ${a.device}` : ''}</span>
                    {a.serial && <span className="tabular">SN {a.serial}</span>}
                    <span>{dt(a.occurred_at)}</span>
                    <span>{c.sources[a.source]}</span>
                  </p>
                </div>
                {a.status === 'review' && (
                  <div className="flex flex-wrap items-start gap-2 sm:justify-end">
                    {canFault && !unmatched && (
                      <form action={reviewAlarm}>
                        <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="alarmId" value={a.id} /><input type="hidden" name="decision" value="fault" /><input type="hidden" name="back" value={here} />
                        <button className="btn btn-primary min-h-9 py-1 text-sm" type="submit"><TriangleAlert className="size-4" aria-hidden />{c.toFault}</button>
                      </form>
                    )}
                    {isOwner && unmatched && plantDevices.length > 0 && (
                      <details className="relative">
                        <summary className="btn min-h-9 cursor-pointer list-none py-1 text-sm [&::-webkit-details-marker]:hidden"><Link2 className="size-4" aria-hidden />{c.assign}</summary>
                        <form action={assignAlarm} className="card absolute right-0 z-10 mt-2 flex w-72 flex-col gap-2 p-3 shadow-lg">
                          <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="alarmId" value={a.id} /><input type="hidden" name="back" value={here} />
                          <select name="positionId" required className="input" defaultValue="" aria-label={c.assign}>
                            <option value="" disabled>{c.choose}</option>
                            {plantDevices.map((d) => <option key={d.id} value={d.id}>{d.code}{d.name ? ` · ${d.name}` : ''}</option>)}
                          </select>
                          <button className="btn btn-primary" type="submit">{c.assign}</button>
                        </form>
                      </details>
                    )}
                    {isOwner && (
                      <details className="relative">
                        <summary className="btn min-h-9 cursor-pointer list-none py-1 text-sm [&::-webkit-details-marker]:hidden">{c.dismiss}</summary>
                        <form action={reviewAlarm} className="card absolute right-0 z-10 mt-2 flex w-72 flex-col gap-2 p-3 shadow-lg">
                          <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="alarmId" value={a.id} /><input type="hidden" name="decision" value="dismiss" /><input type="hidden" name="back" value={here} />
                          <label className="label" htmlFor={`r-${a.id}`}>{c.dismissReason}</label>
                          <input id={`r-${a.id}`} name="reason" required maxLength={300} className="input" />
                          <button className="btn" type="submit">{c.dismiss}</button>
                        </form>
                      </details>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-ok-soft text-ok"><BellRing className="size-6" aria-hidden /></span>
          <p className="font-semibold">{counts.all ? c.noneHere : c.none}</p>
          {!counts.all && <p className="max-w-md text-sm text-ink-2">{c.noneLead}</p>}
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label={fill(c.page, { p: String(page), n: String(pages) })}>
          {page > 1 ? <Link className="btn min-h-9 py-1" href={q({ p: page - 1 })} aria-label={c.prev}><ChevronLeft className="size-4" aria-hidden /></Link> : <span className="btn min-h-9 py-1 opacity-40" aria-hidden><ChevronLeft className="size-4" /></span>}
          <span className="tabular text-sm text-ink-2">{fill(c.page, { p: String(page), n: String(pages) })}</span>
          {page < pages ? <Link className="btn min-h-9 py-1" href={q({ p: page + 1 })} aria-label={c.next}><ChevronRight className="size-4" aria-hidden /></Link> : <span className="btn min-h-9 py-1 opacity-40" aria-hidden><ChevronRight className="size-4" /></span>}
        </nav>
      )}
    </div>
  );
}
