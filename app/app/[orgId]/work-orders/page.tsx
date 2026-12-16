import type { Metadata } from 'next';
import Link from 'next/link';
import { ClipboardList, X } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { opsCopy } from '@/lib/copy/ops';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, ordersOf, peopleOf, plantsOf, teamOf } from '@/lib/data';
import { fmtDate, todayIso } from '@/lib/dates';
import { OrderList } from '@/components/ops/OrderList';
import { CreateOrderForm } from '@/components/ops/CreateOrderForm';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: opsCopy(lang).orders };
}

export default async function WorkOrders({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = opsCopy(lang);
  const owner = me.role === 'owner';
  const filter = (['active', 'mine', 'done', 'all'] as const).find((f) => f === sp.f) ?? (me.role === 'technician' ? 'mine' : 'active');
  const [rows, people, plants, team] = await Promise.all([ordersOf(orgId, { filter, userId: user.id, plant: sp.plant }), peopleOf(orgId), owner || sp.plant ? plantsOf(orgId) : Promise.resolve([]), owner ? teamOf(orgId) : Promise.resolve([])]);
  const onPlant = sp.plant ? plants.find((x) => x.id === sp.plant) : undefined;
  const pq = onPlant ? `&plant=${onPlant.id}` : '';
  const assignees = team.filter((m) => m.status === 'active' && m.role !== 'viewer').map((m) => ({ id: m.userId, name: m.name || m.email || '—' }));
  const base = `/app/${orgId}/work-orders`;
  const okMsg = sp.ook ? c.done[sp.ook] : null;
  return (
    <div className="flex flex-col gap-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.orders}</h1><p className="mt-1 text-ink-2">{c.ordersLead}</p></header>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.oe && <p className="error" role="alert">{c.err[sp.oe] ?? c.err.generic}</p>}
      {owner && plants.length > 0 && (
        <details id="new" data-tour="wo-new" className="card p-0" open={sp.new === '1'}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-6 font-semibold text-brand [&::-webkit-details-marker]:hidden">+ {c.newOrder}</summary>
          <div className="border-t border-line p-6"><CreateOrderForm c={c} orgId={orgId} back={base} plants={plants} people={assignees} /></div>
        </details>
      )}
      {onPlant && <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">{c.fields.plant}: <Link href={`${base}?f=${filter}`} className="badge bg-brand-soft text-brand-ink">{onPlant.code} · {onPlant.name} <X className="size-3" aria-label="×" /></Link></p>}
      <nav className="flex flex-wrap gap-1" aria-label={c.orders} data-tour="wo-filters">
        {(['active', 'mine', 'done', 'all'] as const).map((f) => (
          <Link key={f} href={`${base}?f=${f}${pq}`} aria-current={f === filter ? 'page' : undefined} className={`inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium ${f === filter ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-2'}`}>{c.filters[f]}</Link>
        ))}
      </nav>
      {rows.length ? <div data-tour="wo-list"><OrderList c={c} orgId={orgId} rows={rows} people={people} today={todayIso()} dateFmt={fmtDate(lang)} /></div> : (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><ClipboardList className="size-6" aria-hidden /></span>
          <p className="font-semibold">{filter === 'mine' ? c.noMyWork : c.noOrders}</p>
        </div>
      )}
    </div>
  );
}
