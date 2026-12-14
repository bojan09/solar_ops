// Plant page status strip: production this month (owners/viewers), open faults by severity, active work orders by
// stage, next deadline; then the open faults and active work orders themselves. Same figures and colours as the
// company overview (components/dash/Viz).
import Link from 'next/link';
import { CalendarClock, ClipboardList, Factory, TriangleAlert } from 'lucide-react';
import { dashCopy } from '@/lib/copy/dash';
import { SEVERITY_TONE, opsCopy } from '@/lib/copy/ops';
import { productionCopy } from '@/lib/copy/production';
import { fill, type Lang } from '@/lib/i18n';
import { dailyOf, deadlinesOf, faultsOf, ordersOf, peopleOf, performanceOf, periodRange } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { fmtDate, todayIso } from '@/lib/dates';
import { OrderList } from '@/components/ops/OrderList';
import { SegmentBar, Sparkline, StatTile } from './Viz';

const DAY = 86400000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export async function PlantStatus({ orgId, plantId, lang, showProduction }: { orgId: string; plantId: string; lang: Lang; showProduction: boolean }) {
  const k = dashCopy(lang); const c = opsCopy(lang); const pc = productionCopy(lang);
  const today = todayIso();
  const month = periodRange('month', today); const last30 = periodRange('last30', today);
  const [faults, orders, people, dls, perf, daily] = await Promise.all([
    faultsOf(orgId, { status: 'open', plant: plantId, limit: 200 }), ordersOf(orgId, { filter: 'active', plant: plantId }), peopleOf(orgId), deadlinesOf(orgId),
    showProduction ? performanceOf(orgId, month.from, month.to) : Promise.resolve([]), showProduction ? dailyOf(plantId, last30.from, last30.to) : Promise.resolve([]),
  ]);
  const base = `/app/${orgId}`;
  const pf = perf.find((p) => p.plant_id === plantId);
  const hasProd = !!pf && pf.days > 0;
  const ratio = hasProd && pf!.expected_kwh > 0 ? pf!.actual_kwh / pf!.expected_kwh : null;
  const byDay = new Map(daily.map((d) => [d.day, d.kwh]));
  const spark: (number | null)[] = []; for (let d = last30.from; d <= last30.to; d = addDays(d, 1)) spark.push(byDay.get(d) ?? null);
  const next = dls.filter((d) => d.plant_id === plantId && d.due_date <= addDays(today, 90)).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const daysTo = next ? Math.round((Date.parse(`${next.due_date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY) : 0;
  const critical = faults.filter((f) => f.severity === 'critical').length;
  const sev = (['critical', 'major', 'minor'] as const).map((s) => ({ key: s, label: k.sev[s], value: faults.filter((f) => f.severity === s).length, color: `var(--viz-${s === 'critical' ? 'critical' : s === 'major' ? 'serious' : 'warning'})` }));
  const stages = [
    { key: 'waiting', label: k.stages.waiting, value: orders.filter((w) => ['open', 'assigned', 'accepted'].includes(w.status)).length, color: 'var(--viz-stage-1)' },
    { key: 'working', label: k.stages.working, value: orders.filter((w) => ['in_progress', 'paused'].includes(w.status)).length, color: 'var(--viz-stage-2)' },
    { key: 'check', label: k.stages.check, value: orders.filter((w) => w.status === 'completed').length, color: 'var(--viz-stage-3)' },
  ];
  const dateFmt = fmtDate(lang);

  return (
    <section aria-labelledby="pstat-h" className="flex flex-col gap-4">
      <h2 id="pstat-h" className="sr-only">{k.plantStatus}</h2>
      <div className={`grid gap-3 sm:grid-cols-2 ${showProduction ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        {showProduction && (
          <StatTile href={`${base}/production?plant=${plantId}`} Icon={Factory} tone="text-brand" label={k.kpi.production}
            value={hasProd ? formatNumber(Math.round(pf!.actual_kwh), lang) : '—'} unit={hasProd ? 'kWh' : undefined}
            context={ratio !== null ? fill(k.kpi.productionCtx, { p: String(Math.round(ratio * 100)) }) : k.kpi.productionNone}>
            {daily.length > 0 && <Sparkline values={spark} label={pc.title} />}
          </StatTile>
        )}
        <StatTile href={`${base}/faults?plant=${plantId}`} Icon={TriangleAlert} tone={critical ? 'text-danger' : faults.length ? 'text-warn' : 'text-ink-3'} label={k.openFaults}
          value={String(faults.length)} context={faults.length ? undefined : k.kpi.faultsNone}>
          {faults.length > 0 && <SegmentBar parts={sev} label={k.openFaults} />}
        </StatTile>
        <StatTile href={`${base}/work-orders?plant=${plantId}`} Icon={ClipboardList} tone="text-brand" label={k.kpi.orders}
          value={String(orders.length)} context={orders.length ? undefined : k.kpi.ordersNone}>
          {orders.length > 0 && <SegmentBar parts={stages} label={k.kpi.orders} />}
        </StatTile>
        <StatTile href={`${base}/deadlines`} Icon={CalendarClock} tone={next && daysTo < 0 ? 'text-danger' : next && daysTo <= 30 ? 'text-warn' : 'text-ink-3'} label={k.nextDeadline}
          value={next ? dateFmt(next.due_date) : '—'}
          context={next ? `${next.title} · ${daysTo < 0 ? k.overdueTag : daysTo === 0 ? k.today : fill(k.inDays, { n: String(daysTo) })}` : k.noNextDeadline} />
      </div>
      {(faults.length > 0 || orders.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {faults.length > 0 && (
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex items-end justify-between"><h3 className="font-semibold">{k.openFaults}</h3><Link href={`${base}/faults?plant=${plantId}`} className="text-sm font-medium text-brand">{k.allFaults} →</Link></div>
              <ul className="card divide-y divide-line overflow-hidden p-0">
                {faults.slice(0, 4).map((f) => (
                  <li key={f.id}>
                    <Link href={`${base}/faults/${f.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                      <TriangleAlert className={`size-4 shrink-0 ${f.severity === 'critical' ? 'text-danger' : 'text-warn'}`} aria-hidden />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{f.title}</span><span className="block text-xs text-ink-3">{f.number}{f.positions?.code ? ` · ${f.positions.code}` : ''}</span></span>
                      <span className={`badge shrink-0 ${SEVERITY_TONE[f.severity] ?? ''}`}>{c.severities[f.severity]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {orders.length > 0 && (
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex items-end justify-between"><h3 className="font-semibold">{k.orders}</h3><Link href={`${base}/work-orders?plant=${plantId}`} className="text-sm font-medium text-brand">{k.allOrders} →</Link></div>
              <OrderList c={c} orgId={orgId} rows={orders.slice(0, 4)} people={people} today={today} dateFmt={dateFmt} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
