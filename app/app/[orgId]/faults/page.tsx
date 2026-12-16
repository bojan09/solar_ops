import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, MapPin, TriangleAlert, X } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { FAULT_TONE, SEVERITY_TONE, opsCopy } from '@/lib/copy/ops';
import { currentUser } from '@/lib/supabase/server';
import { faultsOf, membershipIn, peopleOf, plantsOf } from '@/lib/data';
import { fmtDateTime } from '@/lib/dates';
import { ReportFaultForm } from '@/components/ops/ReportFaultForm';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: opsCopy(lang).faults };
}

export default async function Faults({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = opsCopy(lang);
  const canReport = me.role !== 'viewer';
  const status = sp.s === 'all' ? undefined : sp.s && sp.s in c.faultStatuses ? sp.s : 'open';
  const [rows, people, plants] = await Promise.all([faultsOf(orgId, { status, plant: sp.plant }), peopleOf(orgId), plantsOf(orgId)]);
  const onPlant = sp.plant ? plants.find((x) => x.id === sp.plant) : undefined;
  const pq = onPlant ? `&plant=${onPlant.id}` : '';
  const base = `/app/${orgId}/faults`;
  const dt = fmtDateTime(lang);
  const okMsg = sp.ook ? c.done[sp.ook] : null;
  const tabs: [string, string][] = [['open', c.filters.open], ['wo_created', c.faultStatuses.wo_created], ['resolved', c.faultStatuses.resolved], ['dismissed', c.faultStatuses.dismissed], ['all', c.filters.all]];
  return (
    <div className="flex flex-col gap-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.faults}</h1><p className="mt-1 text-ink-2">{c.faultsLead}</p></header>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.oe && <p className="error" role="alert">{c.err[sp.oe] ?? c.err.generic}</p>}
      {canReport && plants.length > 0 && (
        <details className="card p-0" open={!!sp.report} data-tour="fault-report">
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-6 font-semibold text-danger [&::-webkit-details-marker]:hidden"><TriangleAlert className="mr-2 size-4" aria-hidden />{c.report}</summary>
          <div className="border-t border-line p-6"><ReportFaultForm c={c} orgId={orgId} plants={plants} back={base} /></div>
        </details>
      )}
      {onPlant && <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">{c.fields.plant}: <Link href={`${base}?s=${status ?? 'all'}`} className="badge bg-brand-soft text-brand-ink">{onPlant.code} · {onPlant.name} <X className="size-3" aria-label="×" /></Link></p>}
      <nav className="flex flex-wrap gap-1" aria-label={c.faults} data-tour="fault-filters">
        {tabs.map(([k, label]) => <Link key={k} href={`${base}?s=${k}${pq}`} aria-current={(status ?? 'all') === k ? 'page' : undefined} className={`inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium ${(status ?? 'all') === k ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-2'}`}>{label}</Link>)}
      </nav>
      {rows.length ? (
        <ul className="card divide-y divide-line overflow-hidden p-0" data-tour="fault-list">
          {rows.map((f) => (
            <li key={f.id}>
              <Link href={`${base}/${f.id}`} className="flex min-h-16 items-center gap-3 px-5 py-3 hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="tabular text-xs font-semibold text-ink-3">{f.number}</span>
                    <span className={`badge ${SEVERITY_TONE[f.severity]}`}>{c.severities[f.severity]}</span>
                    <span className={`badge ${FAULT_TONE[f.status]}`}>{c.faultStatuses[f.status]}{f.work_orders ? ` · ${f.work_orders.number}` : ''}</span>
                  </span>
                  <span className="mt-1 block truncate font-medium">{f.title}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{f.plants?.code}{f.positions ? ` · ${f.positions.code}` : ''}</span>
                    <span>{dt(f.reported_at)} · {f.reported_by ? people.get(f.reported_by) ?? '—' : '—'}</span>
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-ok-soft text-ok"><TriangleAlert className="size-6" aria-hidden /></span>
          <p className="font-semibold">{c.noFaults}</p><p className="max-w-md text-sm text-ink-2">{c.noFaultsLead}</p>
        </div>
      )}
    </div>
  );
}
