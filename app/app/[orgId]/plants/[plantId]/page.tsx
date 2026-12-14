import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Navigation, Pencil, Trash2 } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { plantsCopy } from '@/lib/copy/plants';
import { currentUser } from '@/lib/supabase/server';
import { catalogOf, contactsOf, membershipIn, plantIn, plantStructure } from '@/lib/data';
import { contactsCopy } from '@/lib/copy/contacts';
import { ContactCard } from '@/components/contacts/ContactCard';
import { equipmentCopy } from '@/lib/copy/equipment';
import { importCopy } from '@/lib/copy/importing';
import { StructureSection } from '@/components/equipment/StructureSection';
import { formatNumber } from '@/lib/format';
import { STATUS_PIN, STATUS_TONE } from '@/lib/plants';
import { directionsUrl } from '@/lib/geo';
import { PlantsMap } from '@/components/plants/PlantsMap';
import { SubmitButton } from '@/components/SubmitButton';
import { deletePlant } from '../actions';
import { PlantStatus } from '@/components/dash/PlantStatus';

export async function generateMetadata({ params }: { params: Promise<{ orgId: string; plantId: string }> }): Promise<Metadata> {
  const { orgId, plantId } = await params;
  const p = await plantIn(orgId, plantId);
  return { title: p ? `${p.code} · ${p.name}` : 'Plant' };
}

export default async function PlantDetail({ params, searchParams }: { params: Promise<{ orgId: string; plantId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId, plantId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const p = await plantIn(orgId, plantId);
  if (!p) notFound();
  const { lang } = await getDict();
  const c = plantsCopy(lang);
  const ec = equipmentCopy(lang);
  const owner = me.role === 'owner';
  const [{ tree, totals }, { types, models }, contacts] = await Promise.all([plantStructure(p.id), catalogOf(orgId), contactsOf(orgId, p.id)]);
  const cc = contactsCopy(lang);
  const base = `/app/${orgId}/plants`;
  const loc = p.lat != null && p.lng != null ? { lat: Number(p.lat), lng: Number(p.lng) } : null;
  const date = (d: string | null) => (d ? new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { dateStyle: 'medium', timeZone: 'Europe/Skopje' }).format(new Date(d)) : c.notSet);
  const n = (v: number | null, unit: string) => (v != null ? `${formatNumber(Number(v), lang)} ${unit}` : c.notSet);
  const facts: [string, string][] = [
    [c.fields.dc_kwp, n(p.dc_kwp, 'kWp')], [c.fields.ac_kw, n(p.ac_kw, 'kW')], [c.fields.export_limit_kw, n(p.export_limit_kw, 'kW')],
    [c.fields.commissioned_on, p.commissioned_on ? date(p.commissioned_on) : c.notSet], [c.fields.mounting, p.mounting ? c.mountings[p.mounting] : c.notSet],
    [c.fields.city, p.city || c.notSet], [c.fields.address, p.address || c.notSet],
    [c.fields.grid_point, p.grid_point || c.notSet], [c.fields.voltage_level, p.voltage_level || c.notSet], [c.fields.dso, p.dso || c.notSet],
  ];

  return (
    <div className="flex flex-col gap-6">
      {sp.created && <p className="ok" role="status">{c.created}</p>}
      {sp.saved && <p className="ok" role="status">{c.saved}</p>}
      {sp.ok && sp.ok in ec && <p className="ok" role="status">{ec[sp.ok as 'saved']}</p>}
      <Link href={base} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.detail.back}</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="tabular rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold text-ink-2">{p.code}</span>
            <span className={`badge ${STATUS_TONE[p.status] ?? ''}`}>{c.statuses[p.status] ?? p.status}</span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{p.name}</h1>
        </div>
        <div className="flex gap-2">
          {loc && <a href={directionsUrl(loc)} target="_blank" rel="noopener" className="btn"><Navigation className="size-4" aria-hidden />{c.directions}</a>}
          {owner && <Link href={`${base}/${p.id}/edit`} className="btn btn-primary"><Pencil className="size-4" aria-hidden />{c.edit}</Link>}
        </div>
      </header>

      <PlantStatus orgId={orgId} plantId={p.id} lang={lang} showProduction={me.role !== 'technician'} />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="card p-6" aria-labelledby="facts-h">
          <h2 id="facts-h" className="text-lg font-semibold">{c.detail.overview}</h2>
          <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k} className="border-b border-line pb-2">
                <dt className="text-xs text-ink-3">{k}</dt>
                <dd className="tabular mt-0.5 font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {p.description && <p className="mt-4 whitespace-pre-line text-ink-2">{p.description}</p>}
          <p className="mt-4 text-xs text-ink-3">{c.detail.created} {date(p.created_at)} · {c.detail.updated} {date(p.updated_at)}</p>
        </section>
        <section className="card flex flex-col gap-3 p-4" aria-labelledby="loc-h">
          <h2 id="loc-h" className="px-2 pt-2 text-lg font-semibold">{c.fields.location}</h2>
          {loc ? (
            <>
              <PlantsMap pins={[{ id: p.id, ...loc, label: p.code, color: STATUS_PIN[p.status] ?? '#64748b' }]} label={p.name} attribution={c.attribution} />
              <p className="tabular px-2 text-sm text-ink-3">{loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}</p>
            </>
          ) : (
            <p className="px-2 pb-2 text-ink-2">{c.noLocation}{owner && <> · <Link className="font-medium text-brand" href={`${base}/${p.id}/edit`}>{c.edit}</Link></>}</p>
          )}
        </section>
      </div>

      <StructureSection importLabel={importCopy(lang).open} c={ec} lang={lang} orgId={orgId} plant={{ id: p.id, code: p.code }} owner={owner} tree={tree} totals={totals} types={types} models={models}
        error={sp.e} generated={sp.generated} />

      <section aria-labelledby="pc-h" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="pc-h" className="text-xl font-semibold">{cc.plantSection}</h2>
          <Link href={`/app/${orgId}/contacts?plant=${p.id}`} className="text-sm font-medium text-brand">{cc.all} →</Link>
        </div>
        {contacts.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{contacts.slice(0, 6).map((x) => <li key={x.id}><ContactCard c={cc} x={x} /></li>)}</ul>
        ) : <p className="card text-sm text-ink-2">{cc.none}</p>}
      </section>

      {owner && (
        <details id="delete" className="card group p-0" open={!!sp.error}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold text-danger [&::-webkit-details-marker]:hidden"><Trash2 className="size-4" aria-hidden />{c.delete}</summary>
          <form action={deletePlant} className="space-y-3 border-t border-line px-5 py-4">
            <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="plantId" value={p.id} />
            <p className="font-semibold">{c.deleteConfirm}</p>
            <p className="text-sm text-ink-2">{fill(c.deleteLead, { code: p.code })}</p>
            {sp.error && <p className="error" role="alert">{c.err[sp.error] ?? c.err.generic}</p>}
            <div className="flex max-w-sm gap-2">
              <input name="confirm" className="input tabular uppercase" aria-label={c.deleteType} autoComplete="off" required />
              <SubmitButton pending={c.deleting} className="btn btn-danger">{c.delete}</SubmitButton>
            </div>
          </form>
        </details>
      )}
    </div>
  );
}
