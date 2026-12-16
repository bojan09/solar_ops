import type { Metadata } from 'next';
import Link from 'next/link';
import { List, Map as MapIcon, MapPin, Plus, Search, Zap } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { plantsCopy } from '@/lib/copy/plants';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, plantsOf } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { STATUS_PIN, STATUS_TONE } from '@/lib/plants';
import { directionsUrl } from '@/lib/geo';
import { PlantsMap } from '@/components/plants/PlantsMap';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: plantsCopy(lang).title };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

export default async function Plants({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = plantsCopy(lang);
  const all = await plantsOf(orgId);
  const q = (sp.q ?? '').trim().toLowerCase();
  const status = sp.status ?? '';
  const plants = all.filter((p) => (!q || `${p.code} ${p.name} ${p.city ?? ''}`.toLowerCase().includes(q)) && (!status || p.status === status));
  const view = sp.view === 'map' ? 'map' : 'list';
  const owner = me.role === 'owner';
  const base = `/app/${orgId}/plants`;
  const qs = (o: Record<string, string>) => { const u = new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...o }); const s = u.toString(); return s ? `?${s}` : ''; };
  const located = plants.filter((p) => p.lat != null && p.lng != null);
  const pins = located.map((p) => ({
    id: p.id, lat: Number(p.lat), lng: Number(p.lng), label: p.code, color: STATUS_PIN[p.status] ?? '#64748b',
    popup: `<b>${esc(p.name)}</b><br>${esc(c.statuses[p.status] ?? p.status)}${p.dc_kwp ? ` · ${formatNumber(Number(p.dc_kwp), lang)} kWp` : ''}<br><a class="so-pop-link" href="${base}/${p.id}">${esc(c.open)}</a> · <a class="so-pop-link" href="${directionsUrl({ lat: Number(p.lat), lng: Number(p.lng) })}" target="_blank" rel="noopener">${esc(c.directions)}</a>`,
  }));

  return (
    <div className="flex flex-col gap-6">
      {sp.deleted && <p className="ok" role="status">{c.deleted}</p>}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1>
          <p className="mt-1 text-ink-2">{all.length ? fill(c.count, { n: String(all.length) }) : c.lead}</p>
        </div>
        {owner && <Link href={`${base}/new`} data-tour="plant-add" className="btn btn-primary"><Plus className="size-4" aria-hidden />{c.add}</Link>}
      </header>

      {all.length === 0 ? (
        <section className="card flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-sun-soft text-sun-strong"><Zap className="size-7" aria-hidden /></span>
          <h2 className="text-xl font-semibold">{owner ? c.emptyTitle : c.none}</h2>
          <p className="max-w-md text-ink-2">{owner ? c.emptyLead : c.emptyViewer}</p>
          {owner && <Link href={`${base}/new`} className="btn btn-primary btn-lg"><Plus className="size-4" aria-hidden />{c.add}</Link>}
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <form className="flex min-w-0 flex-1 gap-2" role="search" data-tour="plant-search">
              <input type="hidden" name="view" value={view} />
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
                <input name="q" defaultValue={sp.q ?? ''} className="input pl-9" placeholder={c.search} aria-label={c.search} type="search" />
              </div>
              <select name="status" defaultValue={status} className="input w-auto" aria-label={c.fields.status}>
                <option value="">{c.all}</option>
                {Object.entries(c.statuses).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <button className="btn" type="submit"><Search className="size-4" aria-hidden /><span className="sr-only">{c.search}</span></button>
            </form>
            <nav className="inline-flex rounded-xl border border-line bg-surface p-1" aria-label={`${c.list} / ${c.map}`} data-tour="plant-view">
              <Link href={`${base}${qs({ view: 'list' })}`} aria-current={view === 'list' ? 'page' : undefined} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ${view === 'list' ? 'bg-brand-soft text-brand-ink' : 'text-ink-2'}`}><List className="size-4" aria-hidden />{c.list}</Link>
              <Link href={`${base}${qs({ view: 'map' })}`} aria-current={view === 'map' ? 'page' : undefined} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ${view === 'map' ? 'bg-brand-soft text-brand-ink' : 'text-ink-2'}`}><MapIcon className="size-4" aria-hidden />{c.map}</Link>
            </nav>
          </div>

          {plants.length === 0 && <p className="card text-ink-2">{c.noMatch}</p>}

          {view === 'map' && plants.length > 0 && (
            <section className="space-y-3">
              <PlantsMap pins={pins} label={c.mapAll} attribution={c.attribution} />
              {located.length < plants.length && <p className="text-sm text-ink-3">{fill(c.locationMissing, { n: String(plants.length - located.length) })}</p>}
            </section>
          )}

          {view === 'list' && plants.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-tour="plant-list">
              {plants.map((p) => (
                <li key={p.id}>
                  <Link href={`${base}/${p.id}`} className="card card-hover flex h-full flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="tabular rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold text-ink-2">{p.code}</span>
                      <span className={`badge ${STATUS_TONE[p.status] ?? ''}`}>{c.statuses[p.status] ?? p.status}</span>
                    </div>
                    <div>
                      <div className="font-semibold">{p.name}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-sm text-ink-3"><MapPin className="size-3.5" aria-hidden />{p.city || (p.lat != null ? '' : c.noLocation)}{p.lat == null && p.city ? ` · ${c.noLocation}` : ''}</div>
                    </div>
                    <div className="mt-auto flex gap-4 border-t border-line pt-3 text-sm">
                      <span><span className="tabular font-semibold">{p.dc_kwp != null ? formatNumber(Number(p.dc_kwp), lang) : c.notSet}</span> <span className="text-ink-3">kWp</span></span>
                      <span><span className="tabular font-semibold">{p.ac_kw != null ? formatNumber(Number(p.ac_kw), lang) : c.notSet}</span> <span className="text-ink-3">kW AC</span></span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
