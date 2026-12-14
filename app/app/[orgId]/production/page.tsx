import type { Metadata } from 'next';
import Link from 'next/link';
import { Factory, Plus, Upload } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { fill } from '@/lib/fill';
import { productionCopy } from '@/lib/copy/production';
import { currentUser } from '@/lib/supabase/server';
import { PERIODS, dailyOf, downtimeOf, membershipIn, performanceOf, periodRange, plantsOf, settingsOf, type Period } from '@/lib/data';
import { nowMs, todayIso } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { lostEnergy, mkdOf } from '@/lib/energy';
import { ProductionChart, type DayPoint } from '@/components/production/ProductionChart';
import { Meter } from '@/components/dash/Viz';
import { SubmitButton } from '@/components/SubmitButton';
import { deleteDay, saveDay } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: productionCopy(lang).title };
}

// Calendar day in Skopje → UTC instant of its start (CET/CEST difference is at most an hour of night: no yield).
const dayStartMs = (d: string) => Date.parse(`${d}T00:00:00Z`) - 3600000;

export default async function Production({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = productionCopy(lang);
  const isOwner = me.role === 'owner';
  const today = todayIso();
  const period: Period = (PERIODS as string[]).includes(sp.period ?? '') ? (sp.period as Period) : 'month';
  const { from, to } = periodRange(period, today);
  const plants = await plantsOf(orgId);
  const base = `/app/${orgId}/production`;
  const n = (v: number) => formatNumber(Math.round(v), lang);

  if (!plants.length) {
    return (
      <div className="flex flex-col gap-6">
        <header><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></header>
        <div className="card px-6 py-12 text-center text-ink-2">{c.noPlants}</div>
      </div>
    );
  }

  const [perf, settings, downtime] = await Promise.all([performanceOf(orgId, from, to), settingsOf(orgId), downtimeOf(orgId, new Date(dayStartMs(from)).toISOString())]);
  const endMs = Math.min(nowMs(), dayStartMs(to) + 86400000);
  const losses = new Map(lostEnergy(downtime, dayStartMs(from), endMs, settings.yieldTable).map((l) => [l.plantId, l]));
  const byId = new Map(perf.map((p) => [p.plant_id, p]));
  const rows = plants.map((p) => ({ plant: p, perf: byId.get(p.id), loss: losses.get(p.id) }));
  const selected = rows.find((r) => r.plant.id === sp.plant) ?? rows.find((r) => (r.perf?.days ?? 0) > 0) ?? rows[0];
  const days = await dailyOf(selected.plant.id, from, to);
  const dayMap = new Map(days.map((d) => [d.day, d.kwh]));
  const kwp = selected.perf?.kwp ?? 0;
  const points: DayPoint[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    points.push({ day: d, kwh: dayMap.get(d) ?? null, expected: kwp * settings.yieldTable[new Date(t).getUTCMonth()] });
  }
  const totActual = perf.reduce((a, p) => a + p.actual_kwh, 0);
  const totExpected = perf.reduce((a, p) => a + p.expected_kwh, 0);
  const totLoss = [...losses.values()].reduce((a, l) => a + l.kwh, 0);
  const periodDays = points.length;
  const q = (over: Record<string, string>) => `${base}?${new URLSearchParams({ period, plant: selected.plant.id, ...over })}`;
  const here = q({});
  const totRatio = totExpected > 0 ? totActual / totExpected : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></div>
        {isOwner && <Link href={`${base}/import?plant=${selected.plant.id}`} className="btn btn-primary"><Upload className="size-4" aria-hidden />{c.import}</Link>}
      </header>
      {sp.pk && c.done[sp.pk] && <p className="ok" role="status">{c.done[sp.pk]}</p>}
      {sp.pe && <p className="error" role="alert">{c.err[sp.pe] ?? c.err.generic}</p>}

      <nav className="flex flex-wrap gap-1" aria-label={c.title}>
        {PERIODS.map((k) => (
          <Link key={k} href={`${base}?${new URLSearchParams({ period: k, plant: selected.plant.id })}`} aria-current={period === k ? 'page' : undefined}
            className={`inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium ${period === k ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-2'}`}>{c.periods[k]}</Link>
        ))}
      </nav>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={c.periods[period]}>
        <div className="card p-4"><p className="text-sm text-ink-2">{c.actual}</p><p className="tabular mt-1 text-2xl font-semibold">{n(totActual)} <span className="text-base font-normal text-ink-3">kWh</span></p></div>
        <div className="card p-4"><p className="text-sm text-ink-2">{c.expected}</p><p className="tabular mt-1 text-2xl font-semibold">{n(totExpected)} <span className="text-base font-normal text-ink-3">kWh</span></p></div>
        <div className="card p-4"><p className="text-sm text-ink-2">{c.ratio}</p><p className="mt-1 text-2xl font-semibold">{totRatio !== null ? `${Math.round(totRatio * 100)}%` : '—'}</p>{totRatio !== null && <Meter ratio={totRatio} className="mt-3 w-full" />}</div>
        <div className="card p-4"><p className="text-sm text-ink-2">{c.loss}</p><p className="tabular mt-1 text-2xl font-semibold">{n(totLoss)} <span className="text-base font-normal text-ink-3">kWh</span></p>{settings.tariff !== null && <p className="tabular text-sm text-ink-3">≈ {n(mkdOf(totLoss, settings.tariff))} ден.</p>}</div>
      </section>

      <section className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface-2 text-xs text-ink-3">
              <tr><th className="px-4 py-2">{c.plant}</th><th className="px-4 py-2 text-right">{c.kwp}</th><th className="px-4 py-2 text-right">{c.actual} (kWh)</th><th className="px-4 py-2 text-right">{c.expected} (kWh)</th><th className="px-4 py-2 text-right">{c.ratio}</th><th className="px-4 py-2 text-right">{c.days}</th><th className="px-4 py-2 text-right">{c.loss} (kWh)</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ plant, perf: pf, loss }) => (
                <tr key={plant.id} className={plant.id === selected.plant.id ? 'bg-brand-soft/40 shadow-[inset_3px_0_0_var(--brand)]' : ''}>
                  <td className="px-4 py-2.5"><Link href={q({ plant: plant.id })} className="font-medium text-brand hover:underline" aria-current={plant.id === selected.plant.id ? 'true' : undefined}>{plant.code}</Link> <span className="text-ink-2">{plant.name}</span></td>
                  <td className="tabular px-4 py-2.5 text-right">{pf?.kwp ? formatNumber(pf.kwp, lang) : <span className="text-warn" title={c.noKwp}>—</span>}</td>
                  <td className="tabular px-4 py-2.5 text-right">{pf?.days ? n(pf.actual_kwh) : '—'}</td>
                  <td className="tabular px-4 py-2.5 text-right">{pf?.days ? n(pf.expected_kwh) : '—'}</td>
                  <td className="px-4 py-2.5">{pf?.ratio != null
                    ? <span className="flex items-center justify-end gap-2"><Meter ratio={pf.ratio} className="w-14" /><span className="tabular w-10 text-right font-medium">{Math.round(pf.ratio * 100)}%</span></span>
                    : <span className="block text-right text-ink-3">—</span>}</td>
                  <td className="tabular px-4 py-2.5 text-right text-ink-2">{pf?.days ?? 0} / {periodDays}</td>
                  <td className="tabular px-4 py-2.5 text-right">{loss ? n(loss.kwh) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-4 py-2 text-xs text-ink-3">{c.ratioHint} {c.lossLead}</p>
      </section>

      <section className="card flex flex-col gap-4 p-6" aria-labelledby="chart-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="chart-h" className="text-lg font-semibold">{selected.plant.code} · {selected.plant.name}</h2>
          {selected.loss && <p className="text-sm text-ink-2">{c.loss}: <span className="tabular font-medium">{n(selected.loss.kwh)} kWh</span> · {fill(c.lossHours, { h: String(selected.loss.hours) })}</p>}
        </div>
        {kwp <= 0 && <p className="text-sm text-warn">{c.noKwp}</p>}
        {days.length ? (
          <ProductionChart points={points} lang={lang} title={fill(c.chartTitle, { plant: selected.plant.code, period: c.periods[period] })}
            labels={{ actual: c.actual, expected: c.expected, noData: c.noData, table: c.table, day: c.day, ratio: c.ratio }} />
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Factory className="size-6" aria-hidden /></span>
            <p className="font-semibold">{c.empty}</p><p className="max-w-md text-sm text-ink-2">{c.emptyLead}</p>
          </div>
        )}
        {isOwner && (
          <details className="rounded-xl border border-line" open={!!sp.pe}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium [&::-webkit-details-marker]:hidden"><Plus className="size-4" aria-hidden />{c.addDay}</summary>
            <div className="flex flex-col gap-4 border-t border-line p-4">
              <form action={saveDay} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="plantId" value={selected.plant.id} /><input type="hidden" name="back" value={here} />
                <div><label className="label" htmlFor="pd-day">{c.day}</label><input id="pd-day" name="day" type="date" required max={today} defaultValue={today} className="input tabular" /></div>
                <div><label className="label" htmlFor="pd-kwh">{c.actual} (kWh)</label><input id="pd-kwh" name="kwh" inputMode="decimal" required className="input tabular w-36" /></div>
                <SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton>
              </form>
              {days.length > 0 && (
                <ul className="flex flex-wrap gap-2 text-sm">
                  {days.slice(-14).reverse().map((d) => (
                    <li key={d.day} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1">
                      <span className="tabular">{d.day} · {n(d.kwh)} kWh</span>
                      <form action={deleteDay}><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="plantId" value={selected.plant.id} /><input type="hidden" name="day" value={d.day} /><input type="hidden" name="back" value={here} />
                        <button className="text-xs text-danger hover:underline" type="submit" aria-label={`${c.remove} ${d.day}`}>{c.remove}</button></form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        )}
      </section>
    </div>
  );
}
