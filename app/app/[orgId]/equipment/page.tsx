import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Cpu, Search } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { equipmentCopy } from '@/lib/copy/equipment';
import { currentUser } from '@/lib/supabase/server';
import { catalogOf, membershipIn, unitsOf } from '@/lib/data';
import { CONDITION_DOT, LIFECYCLE_TONE, typeName } from '@/lib/equipment';
import { UnitForm } from '@/components/equipment/UnitForm';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: equipmentCopy(lang).equipment };
}

export default async function Equipment({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = equipmentCopy(lang);
  const owner = me.role === 'owner';
  const { types, models } = await catalogOf(orgId);
  const typeId = types.some((t) => t.id === sp.type) ? sp.type : undefined;
  const lifecycle = sp.state && sp.state in c.lifecycles ? sp.state : undefined;
  const { rows, count, page, size } = await unitsOf(orgId, { q: sp.q, type: typeId, lifecycle, page: Number(sp.page) || 1 });
  const typeById = new Map(types.map((t) => [t.id, t]));
  const base = `/app/${orgId}`;
  const pages = Math.max(1, Math.ceil(count / size));
  const qs = (p: number) => `?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(typeId ? { type: typeId } : {}), ...(lifecycle ? { state: lifecycle } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex gap-1 text-sm" aria-label={c.equipment}>
        <span aria-current="page" className="rounded-lg bg-brand-soft px-3 py-2 font-medium text-brand-ink">{c.equipment}</span>
        <Link href={`${base}/catalog`} className="rounded-lg px-3 py-2 font-medium text-ink-2 hover:bg-surface-2">{c.catalog}</Link>
      </nav>
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.equipment}</h1><p className="mt-1 text-ink-2">{c.equipmentLead}</p></header>
      {sp.e && <p className="error" role="alert">{c.err[sp.e] ?? c.err.generic}</p>}

      {owner && (
        models.length === 0 ? <p className="notice">{c.needModel} <Link href={`${base}/catalog`} className="font-semibold underline">{c.goCatalog}</Link></p> : (
          <details className="card p-0" open={count === 0 && !sp.q}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center px-6 font-semibold text-brand [&::-webkit-details-marker]:hidden">+ {c.newUnit}</summary>
            <div className="border-t border-line p-6"><UnitForm c={c} lang={lang} orgId={orgId} models={models} types={types} back={`${base}/equipment`} submitLabel={c.newUnit} /></div>
          </details>
        )
      )}

      <form className="flex flex-wrap gap-2" role="search">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input name="q" type="search" defaultValue={sp.q ?? ''} className="input pl-9" placeholder={c.search} aria-label={c.search} />
        </div>
        <select name="type" defaultValue={typeId ?? ''} className="input w-auto" aria-label={c.fields.type}><option value="">{c.allTypes}</option>{types.map((t) => <option key={t.id} value={t.id}>{typeName(t, lang)}</option>)}</select>
        <select name="state" defaultValue={lifecycle ?? ''} className="input w-auto" aria-label={c.fields.lifecycle}><option value="">{c.allStates}</option>{Object.entries(c.lifecycles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button type="submit" className="btn"><Search className="size-4" aria-hidden /><span className="sr-only">{c.search}</span></button>
      </form>

      {rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Cpu className="size-6" aria-hidden /></span>
          <p className="font-semibold">{c.noUnits}</p><p className="max-w-md text-sm text-ink-2">{c.noUnitsLead}</p>
        </div>
      ) : (
        <>
          <p className="tabular text-sm text-ink-3">{fill(c.count, { n: String(count) })}</p>
          <ul className="card divide-y divide-line overflow-hidden p-0">
            {rows.map((u) => {
              const at = u.installations?.find((i) => !i.removed_at);
              return (
                <li key={u.id}>
                  <Link href={`${base}/equipment/${u.id}`} className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-2">
                    <span className={`size-2.5 shrink-0 rounded-full ${CONDITION_DOT[u.condition]}`} aria-label={c.conditions[u.condition]} role="img" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{u.equipment_models?.manufacturer} {u.equipment_models?.model}</span>
                      <span className="tabular block truncate text-xs text-ink-3">{u.serial ?? '—'}{u.asset_code ? ` · ${u.asset_code}` : ''} · {typeName(typeById.get(u.equipment_models?.type_id ?? ''), lang)}</span>
                    </span>
                    <span className="hidden text-right text-xs sm:block">
                      <span className={`badge ${LIFECYCLE_TONE[u.lifecycle] ?? ''}`}>{c.lifecycles[u.lifecycle]}</span>
                      {at?.positions && <span className="tabular mt-1 block text-ink-3">{at.positions.code}</span>}
                    </span>
                    <ChevronRight className="size-4 text-ink-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
          {pages > 1 && (
            <nav className="flex items-center justify-between" aria-label="pagination">
              {page > 1 ? <Link className="btn btn-sm" href={qs(page - 1)}><ChevronLeft className="size-4" aria-hidden />{c.prev}</Link> : <span />}
              <span className="tabular text-sm text-ink-3">{fill(c.page, { n: `${page} / ${pages}` })}</span>
              {page < pages ? <Link className="btn btn-sm" href={qs(page + 1)}>{c.next}<ChevronRight className="size-4" aria-hidden /></Link> : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
