import Link from 'next/link';
import { AlertTriangle, ArrowRight, BellRing, CalendarClock, CheckCircle2, ClipboardCheck, ClipboardList, Clock, Factory, MapPin, Plus, ShieldCheck, Smartphone, TrendingDown, TriangleAlert, Upload, UserPlus, Users } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { opsCopy } from '@/lib/copy/ops';
import { dashCopy } from '@/lib/copy/dash';
import { productionCopy } from '@/lib/copy/production';
import { currentUser, createClient } from '@/lib/supabase/server';
import { alarmCounts, deadlinesOf, downtimeOf, faultsOf, membershipIn, orgDailyOf, ordersOf, peopleOf, performanceOf, periodRange, plantsOf, settingsOf, teamOf, warrantiesOf } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { lostEnergy, mkdOf } from '@/lib/energy';
import { fmtDate, nowMs, todayIso } from '@/lib/dates';
import { OrderList } from '@/components/ops/OrderList';
import { ProductionChart, type DayPoint } from '@/components/production/ProductionChart';
import { SegmentBar, Sparkline, StatTile } from '@/components/dash/Viz';

const DAY = 86400000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const WAITING = ['open', 'assigned', 'accepted'];
const WORKING = ['in_progress', 'paused'];

// Company overview. Order of reading: what needs attention → the four key figures → production and plant health →
// active work and upcoming deadlines. Technicians see their own work first and no money figures.
export default async function CompanyHome({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!; // the layout already returned 404 for non-members
  const { t, lang } = await getDict();
  const c = opsCopy(lang); const k = dashCopy(lang); const pc = productionCopy(lang);
  const supabase = await createClient();
  const owner = me.role === 'owner'; const tech = me.role === 'technician';
  const today = todayIso();
  const [{ data: org }, team, plants, active, faults, mine, people, alarms] = await Promise.all([
    supabase.from('organizations').select('name').eq('id', orgId).single(),
    teamOf(orgId), plantsOf(orgId), ordersOf(orgId, { filter: 'active' }), faultsOf(orgId, { status: 'open', limit: 500 }),
    me.role === 'viewer' ? Promise.resolve([]) : ordersOf(orgId, { filter: 'mine', userId: user.id }), peopleOf(orgId),
    tech ? Promise.resolve({ review: 0 }) : alarmCounts(orgId),
  ]);
  const base = `/app/${orgId}`;
  const n = (v: number) => formatNumber(Math.round(v), lang);
  const dateFmt = fmtDate(lang);

  // Money and production: owners and viewers only, once there are plants.
  const money = tech || !plants.length ? null : await (async () => {
    const month = periodRange('month', today); const last30 = periodRange('last30', today);
    const since = nowMs() - 30 * DAY;
    const [perfMonth, perf30, settings, down, daily, dls, wars] = await Promise.all([
      performanceOf(orgId, month.from, month.to), performanceOf(orgId, last30.from, last30.to), settingsOf(orgId),
      downtimeOf(orgId, new Date(since).toISOString()), orgDailyOf(orgId, last30.from, last30.to), deadlinesOf(orgId), warrantiesOf(orgId),
    ]);
    const actual = perfMonth.reduce((a, p) => a + p.actual_kwh, 0); const expected = perfMonth.reduce((a, p) => a + p.expected_kwh, 0);
    const loss = lostEnergy(down, since, nowMs(), settings.yieldTable).reduce((a, l) => a + l.kwh, 0);
    const kwpReporting = perf30.filter((p) => daily.plants.has(p.plant_id)).reduce((a, p) => a + p.kwp, 0);
    const points: DayPoint[] = [];
    for (let d = last30.from; d <= last30.to; d = addDays(d, 1)) {
      points.push({ day: d, kwh: daily.byDay.has(d) ? daily.byDay.get(d)! : null, expected: kwpReporting * settings.yieldTable[Number(d.slice(5, 7)) - 1] });
    }
    const plantCode = new Map(plants.map((p) => [p.id, p.code]));
    const upcoming = [
      ...dls.map((x) => ({ key: x.id, due: x.due_date, title: x.title, sub: [pc.kinds[x.kind] ?? x.kind, x.plants?.code].filter(Boolean).join(' · ') })),
      ...wars.map((w, i) => ({ key: `w${i}`, due: w.due_date, title: fill(k.warranty, { model: w.model, n: String(w.units) }), sub: [pc.kinds.warranty, w.plant_id ? plantCode.get(w.plant_id) : null].filter(Boolean).join(' · ') })),
    ].filter((x) => x.due <= addDays(today, 90)).sort((a, b) => a.due.localeCompare(b.due));
    return {
      actual, expected, hasData: perfMonth.some((p) => p.days > 0), ratio: expected > 0 ? actual / expected : null,
      loss, lossMkd: mkdOf(loss, settings.tariff), points, hasDaily: daily.byDay.size > 0,
      perfMonth: new Map(perfMonth.map((p) => [p.plant_id, p])), upcoming, deadlinesOverdue: upcoming.filter((x) => x.due < today).length,
    };
  })();

  // Counts.
  const overdueOf = (rows: typeof active) => rows.filter((w) => w.due_date && w.due_date < today && w.status !== 'completed').length;
  const overdue = overdueOf(active);
  const toCheck = active.filter((w) => w.status === 'completed').length;
  const critical = faults.filter((f) => f.severity === 'critical').length;
  const pending = team.filter((m) => m.status === 'pending').length;
  const members = team.filter((m) => m.status === 'active').length;

  const attention = [
    { key: 'overdue', n: tech ? overdueOf(mine) : overdue, href: `${base}/work-orders`, Icon: Clock, danger: true },
    { key: 'critical', n: critical, href: `${base}/faults`, Icon: TriangleAlert, danger: true },
    { key: 'alarms', n: alarms.review, href: `${base}/alarms`, Icon: BellRing, danger: false },
    { key: 'deadlinesOverdue', n: money?.deadlinesOverdue ?? 0, href: `${base}/deadlines`, Icon: CalendarClock, danger: true },
    { key: 'toCheck', n: owner ? toCheck : 0, href: `${base}/work-orders`, Icon: ClipboardCheck, danger: false },
    { key: 'pending', n: owner ? pending : 0, href: `${base}/team`, Icon: Users, danger: false },
  ].filter((a) => a.n > 0);

  const steps = [
    { done: true, title: t.stepCompany, href: '', Icon: null },
    { done: plants.length > 0, title: t.stepPlants, href: `${base}/plants/new`, Icon: MapPin },
    { done: members > 1, title: t.stepInvite, href: `${base}/team`, Icon: UserPlus },
  ];
  const stepsDone = steps.filter((s) => s.done).length;
  const nextStep = steps.find((s) => !s.done);

  // Plant health: worst first (critical fault, any fault, then lowest share of expected).
  const faultsByPlant = new Map<string, { n: number; critical: boolean }>();
  for (const f of faults) { const x = faultsByPlant.get(f.plant_id) ?? { n: 0, critical: false }; x.n++; x.critical ||= f.severity === 'critical'; faultsByPlant.set(f.plant_id, x); }
  const rank = { critical: 0, fault: 1, ok: 2 } as Record<string, number>;
  const health = plants.map((p) => {
    const f = faultsByPlant.get(p.id); const perf = money?.perfMonth.get(p.id);
    const ratio = perf && perf.days > 0 && perf.expected_kwh > 0 ? perf.actual_kwh / perf.expected_kwh : null;
    return { p, faults: f?.n ?? 0, status: f?.critical ? 'critical' : f ? 'fault' : 'ok', ratio };
  }).sort((a, b) => rank[a.status] - rank[b.status] || (a.ratio ?? 2) - (b.ratio ?? 2));
  const meter = (r: number) => (r >= 0.9 ? { fill: 'var(--brand)', track: 'var(--brand-soft)' } : r >= 0.75 ? { fill: 'var(--viz-warning)', track: 'var(--warn-soft)' } : { fill: 'var(--viz-critical)', track: 'var(--danger-soft)' });
  const dot = { ok: 'bg-ok', fault: 'bg-[var(--viz-warning)]', critical: 'bg-[var(--viz-critical)]' } as Record<string, string>;

  const stageParts = [
    { key: 'waiting', label: k.stages.waiting, value: active.filter((w) => WAITING.includes(w.status)).length, color: 'var(--viz-stage-1)' },
    { key: 'working', label: k.stages.working, value: active.filter((w) => WORKING.includes(w.status)).length, color: 'var(--viz-stage-2)' },
    { key: 'check', label: k.stages.check, value: toCheck, color: 'var(--viz-stage-3)' },
  ];
  const sevParts = [
    { key: 'critical', label: k.sev.critical, value: critical, color: 'var(--viz-critical)' },
    { key: 'major', label: k.sev.major, value: faults.filter((f) => f.severity === 'major').length, color: 'var(--viz-serious)' },
    { key: 'minor', label: k.sev.minor, value: faults.filter((f) => f.severity === 'minor').length, color: 'var(--viz-warning)' },
  ];
  const longDate = new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Skopje' }).format(new Date(nowMs()));
  const daysTo = (d: string) => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY);
  const d = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;

  return (
    <div className="flex flex-col gap-6">
      {sp.joined && <p className="ok" role="status">{fill(t.joinActive, { org: org?.name ?? '' })}</p>}

      <header className="animate-rise flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-ink-3"><span className="first-letter:uppercase">{longDate}</span> · {t.roles[me.role]}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{org?.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {tech && <Link href={`${base}/field`} className="btn btn-primary"><Smartphone className="size-4" aria-hidden />{t.navField}</Link>}
          {me.role !== 'viewer' && plants.length > 0 && <Link href={`${base}/faults?report=1`} className="btn"><TriangleAlert className="size-4 text-danger" aria-hidden />{t.reportFault}</Link>}
          {owner && plants.length > 0 && <Link href={`${base}/work-orders?new=1#new`} className="btn btn-primary"><Plus className="size-4" aria-hidden />{k.newOrder}</Link>}
        </div>
      </header>

      {owner && nextStep && (
        <section className="card animate-rise flex flex-wrap items-center gap-4 p-5" aria-labelledby="setup-h">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3"><h2 id="setup-h" className="font-semibold">{k.setup}</h2><span className="text-sm text-ink-3">{fill(k.setupOf, { n: String(stepsDone), total: String(steps.length) })}</span></div>
            <div className="mt-2 flex h-2 gap-0.5" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={stepsDone} aria-labelledby="setup-h">
              {steps.map((s) => <span key={s.title} className={`flex-1 first:rounded-l-full last:rounded-r-full ${s.done ? 'bg-ok' : 'bg-surface-2'}`} />)}
            </div>
            <p className="mt-2 text-sm text-ink-2">{k.next}: <span className="font-medium text-ink">{nextStep.title}</span></p>
          </div>
          {nextStep.Icon && <Link href={nextStep.href} className="btn btn-primary"><nextStep.Icon className="size-4" aria-hidden />{nextStep.title}</Link>}
        </section>
      )}

      {(plants.length > 0 || tech) && (attention.length ? (
        <section className="card animate-rise p-0" aria-labelledby="att-h" style={d(60)}>
          <h2 id="att-h" className="flex items-center gap-2 px-5 pt-4 pb-2 font-semibold"><AlertTriangle className="size-4 text-warn" aria-hidden />{k.attention}</h2>
          <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {attention.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="group flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-2">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${a.danger ? 'bg-danger-soft text-danger' : 'bg-warn-soft text-warn'}`}><a.Icon className="size-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1 text-sm text-ink-2">{k.att[a.key]}</span>
                  <span className="text-xl font-semibold">{a.n}</span>
                  <ArrowRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="card animate-rise flex items-center gap-3 p-4 text-sm" role="status" style={d(60)}><ShieldCheck className="size-5 shrink-0 text-ok" aria-hidden /><span><span className="font-semibold">{k.allClear}.</span> <span className="text-ink-2">{k.allClearLead}</span></span></p>
      ))}

      {tech && (
        <section aria-labelledby="mine-h" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2"><h2 id="mine-h" className="text-xl font-semibold">{t.myWork}</h2><span className="text-sm text-ink-3">{mine.length}</span></div>
          {mine.length ? <OrderList c={c} orgId={orgId} rows={mine} people={people} today={today} dateFmt={dateFmt} /> : <p className="card text-ink-2">{c.noMyWork}</p>}
        </section>
      )}

      {plants.length > 0 && (
        <section className={`grid gap-3 sm:grid-cols-2 ${tech ? '' : 'xl:grid-cols-4'}`} aria-label={org?.name ?? ''}>
          {money && (
            <StatTile href={`${base}/production`} Icon={Factory} tone="text-brand" label={k.kpi.production} delay={100}
              value={money.hasData ? n(money.actual) : '—'} unit={money.hasData ? 'kWh' : undefined}
              context={money.hasData && money.ratio !== null ? fill(k.kpi.productionCtx, { p: String(Math.round(money.ratio * 100)) }) : k.kpi.productionNone}
            >
              {money.hasDaily && <Sparkline values={money.points.map((p) => p.kwh)} label={k.chart} />}
            </StatTile>
          )}
          {money && (
            <StatTile href={`${base}/production?period=last30`} Icon={TrendingDown} tone={money.loss ? 'text-danger' : 'text-ink-3'} label={k.kpi.loss} delay={150}
              value={n(money.loss)} unit="kWh" context={money.loss ? fill(k.kpi.lossCtx, { mkd: n(money.lossMkd) }) : k.kpi.lossNone} />
          )}
          {tech ? (
            <StatTile href={`${base}/work-orders`} Icon={ClipboardList} tone="text-brand" label={k.kpi.mine} delay={100} value={String(mine.length)}
              context={overdueOf(mine) ? `${k.kpi.mineOverdue}: ${overdueOf(mine)}` : undefined} />
          ) : (
            <StatTile href={`${base}/work-orders`} Icon={ClipboardList} tone="text-brand" label={k.kpi.orders} delay={200} value={String(active.length)}
              context={active.length ? undefined : k.kpi.ordersNone}>
              {active.length > 0 && <SegmentBar parts={stageParts} label={k.kpi.orders} />}
            </StatTile>
          )}
          <StatTile href={`${base}/faults`} Icon={TriangleAlert} tone={critical ? 'text-danger' : faults.length ? 'text-warn' : 'text-ink-3'} label={k.kpi.faults} delay={250} value={String(faults.length)}
            context={faults.length ? undefined : k.kpi.faultsNone}>
            {faults.length > 0 && <SegmentBar parts={sevParts} label={k.kpi.faults} />}
          </StatTile>
        </section>
      )}

      {money && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="card animate-rise flex min-w-0 flex-col gap-3 p-5" aria-labelledby="chart-h" style={d(300)}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h2 id="chart-h" className="font-semibold">{k.chart}</h2><p className="text-xs text-ink-3">{k.chartSub}</p></div>
              <Link href={`${base}/production?period=last30`} className="text-sm font-medium text-brand">{pc.dash.seeAll} →</Link>
            </div>
            {money.hasDaily ? (
              <ProductionChart points={money.points} lang={lang} title={k.chart}
                labels={{ actual: pc.actual, expected: pc.expected, noData: pc.noData, table: pc.table, day: pc.day, ratio: pc.ratio }} />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center text-ink-2">
                <Factory className="size-8 text-ink-3" aria-hidden /><p>{k.chartEmpty}</p>
                {owner && <Link href={`${base}/production/import`} className="btn btn-sm"><Upload className="size-3.5" aria-hidden />{k.importProd}</Link>}
              </div>
            )}
          </section>

          <section className="card animate-rise flex min-w-0 flex-col p-0" aria-labelledby="plants-h" style={d(350)}>
            <div className="flex items-start justify-between gap-2 px-5 pt-5 pb-3">
              <div><h2 id="plants-h" className="font-semibold">{k.plants}</h2><p className="text-xs text-ink-3">{k.plantsSub}</p></div>
              <Link href={`${base}/plants`} className="text-sm font-medium text-brand">{pc.dash.seeAll} →</Link>
            </div>
            <ul className="divide-y divide-line">
              {health.slice(0, 6).map(({ p, faults: nf, status, ratio }) => (
                <li key={p.id}>
                  <Link href={`${base}/plants/${p.id}`} className="flex flex-col gap-2 px-5 py-3 hover:bg-surface-2">
                    <span className="flex items-center gap-2 text-sm">
                      <span className={`size-2.5 shrink-0 rounded-full ${dot[status]}`} title={k.status[status]} aria-hidden />
                      <span className="sr-only">{k.status[status]}:</span>
                      <span className="font-semibold">{p.code}</span><span className="min-w-0 flex-1 truncate text-ink-2">{p.name}</span>
                      {nf > 0 && <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-2"><TriangleAlert className={`size-3.5 ${status === 'critical' ? 'text-danger' : 'text-warn'}`} aria-hidden />{fill(k.plantFaults, { n: String(nf) })}</span>}
                    </span>
                    <span className="flex items-center gap-3">
                      {ratio === null ? (
                        <><span className="h-1.5 flex-1 rounded-full bg-surface-2" aria-hidden /><span className="w-24 text-right text-xs text-ink-3">{k.plantNoData}</span></>
                      ) : (
                        <>
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: meter(ratio).track }} aria-hidden>
                            <span className="block h-full rounded-full" style={{ width: `${Math.min(ratio, 1) * 100}%`, background: meter(ratio).fill }} />
                          </span>
                          <span className="tabular w-24 text-right text-xs font-semibold">{Math.round(ratio * 100)}%</span>
                        </>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {plants.length > 6 && <Link href={`${base}/plants`} className="mt-auto border-t border-line px-5 py-3 text-sm font-medium text-brand">{k.allPlants} ({plants.length}) →</Link>}
          </section>
        </div>
      )}

      {!tech && plants.length === 0 && (
        <section className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <MapPin className="size-8 text-ink-3" aria-hidden /><p className="max-w-md text-ink-2">{k.noPlants}</p>
          {owner && <Link href={`${base}/plants/new`} className="btn btn-primary"><Plus className="size-4" aria-hidden />{k.addPlant}</Link>}
        </section>
      )}

      {!tech && plants.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="act-h" className="flex min-w-0 flex-col gap-3">
            <div className="flex items-end justify-between"><h2 id="act-h" className="text-lg font-semibold">{k.orders}</h2><Link href={`${base}/work-orders`} className="text-sm font-medium text-brand">{k.allOrders} →</Link></div>
            {active.length ? <OrderList c={c} orgId={orgId} rows={active.slice(0, 5)} people={people} today={today} dateFmt={dateFmt} />
              : <p className="card flex items-center gap-2 text-sm text-ink-2"><CheckCircle2 className="size-4 text-ok" aria-hidden />{k.kpi.ordersNone}</p>}
          </section>
          {money && (
            <section aria-labelledby="dl-h" className="flex min-w-0 flex-col gap-3">
              <div className="flex items-end justify-between"><h2 id="dl-h" className="text-lg font-semibold">{k.deadlines}</h2><Link href={`${base}/deadlines`} className="text-sm font-medium text-brand">{k.allDeadlines} →</Link></div>
              {money.upcoming.length ? (
                <ul className="card divide-y divide-line overflow-hidden p-0">
                  {money.upcoming.slice(0, 5).map((x) => {
                    const dd = daysTo(x.due);
                    return (
                      <li key={x.key} className="flex items-center gap-3 px-4 py-3">
                        <CalendarClock className={`size-4 shrink-0 ${dd < 0 ? 'text-danger' : dd <= 30 ? 'text-warn' : 'text-ink-3'}`} aria-hidden />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.title}</span><span className="block truncate text-xs text-ink-3">{x.sub}</span></span>
                        <span className="shrink-0 text-right text-xs"><span className="block font-medium">{dateFmt(x.due)}</span>
                          <span className={dd < 0 ? 'font-semibold text-danger' : 'text-ink-3'}>{dd < 0 ? k.overdueTag : dd === 0 ? k.today : fill(k.inDays, { n: String(dd) })}</span></span>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="card text-sm text-ink-2">{k.noDeadlines}</p>}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
