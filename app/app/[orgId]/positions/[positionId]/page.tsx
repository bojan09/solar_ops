import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, History, Pencil, Wrench } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { equipmentCopy } from '@/lib/copy/equipment';
import { createClient, currentUser } from '@/lib/supabase/server';
import { catalogOf, membershipIn, positionIn } from '@/lib/data';
import { CONDITION_TONE, LIFECYCLE_TONE, typeName } from '@/lib/equipment';
import { formatNumber } from '@/lib/format';
import { SubmitButton } from '@/components/SubmitButton';
import { UnitForm } from '@/components/equipment/UnitForm';
import { AddPositionForm } from '@/components/equipment/AddPositionForm';
import { installUnit, removeUnit, updatePosition, deletePosition } from '../../equipment/actions';
import { opsCopy } from '@/lib/copy/ops';
import { teamOf } from '@/lib/data';
import { ReportFaultForm } from '@/components/ops/ReportFaultForm';
import { CreateOrderForm } from '@/components/ops/CreateOrderForm';

export async function generateMetadata({ params }: { params: Promise<{ orgId: string; positionId: string }> }): Promise<Metadata> {
  const { orgId, positionId } = await params;
  const r = await positionIn(orgId, positionId);
  return { title: r?.pos.code ?? 'Position' };
}

const CHILD_KINDS: Record<string, string[]> = { block: ['inverter', 'device'], inverter: ['mppt', 'string', 'device'], mppt: ['string'], string: ['module'] };

export default async function PositionPage({ params, searchParams }: { params: Promise<{ orgId: string; positionId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId, positionId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const r = await positionIn(orgId, positionId);
  if (!r || !r.plant) notFound();
  const { pos, path, plant, children, history } = r;
  const { lang } = await getDict();
  const c = equipmentCopy(lang);
  const owner = me.role === 'owner';
  const base = `/app/${orgId}`;
  const self = `${base}/positions/${pos.id}`;
  const { types, models } = await catalogOf(orgId);
  const typeById = new Map(types.map((t) => [t.id, t]));
  const holdsUnit = ['inverter', 'module', 'device'].includes(pos.kind);
  const fittingTypes = types.filter((t) => (pos.kind === 'device' ? t.id === pos.type_id : t.position_kind === pos.kind));
  const fittingModels = models.filter((m) => fittingTypes.some((t) => t.id === m.type_id));
  const current = history.find((h) => !h.removed_at) ?? null;

  let spares: { id: string; serial: string | null; asset_code: string | null; model: string }[] = [];
  if (owner && holdsUnit && fittingModels.length) {
    const supabase = await createClient();
    const { data } = await supabase.from('equipment').select('id, serial, asset_code, equipment_models(manufacturer, model)')
      .eq('org_id', orgId).in('model_id', fittingModels.map((m) => m.id)).in('lifecycle', ['registered', 'removed']).order('created_at', { ascending: false }).limit(200);
    spares = (data ?? []).map((u) => { const m = u.equipment_models as unknown as { manufacturer: string; model: string } | null; return { id: u.id, serial: u.serial, asset_code: u.asset_code, model: m ? `${m.manufacturer} ${m.model}` : '' }; });
  }
  const dt = (d: string) => new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Skopje' }).format(new Date(d));
  const childKinds = CHILD_KINDS[pos.kind] ?? [];
  const moduleModels = models.filter((m) => typeById.get(m.type_id)?.position_kind === 'module');
  const deviceTypes = types.filter((t) => t.position_kind === 'device');
  const strings = children.filter((ch) => ch.kind === 'string');
  const mpptIds = children.filter((ch) => ch.kind === 'mppt').map((ch) => ch.id);
  let mpptStrings: typeof children = [];
  if (mpptIds.length) {
    const supabase = await createClient();
    const { data } = await supabase.from('positions').select('*').in('parent_id', mpptIds).order('sort_key').order('code').limit(2000);
    mpptStrings = (data ?? []) as typeof children;
  }
  const label = pos.kind === 'device' ? typeName(typeById.get(pos.type_id ?? ''), lang) : c.kinds[pos.kind];
  const okMsg = sp.ok && sp.ok in c ? (c as unknown as Record<string, string>)[sp.ok] : null;
  const oc = opsCopy(lang);
  const team = owner ? await teamOf(orgId) : [];
  const assignees = team.filter((m) => m.status === 'active' && m.role !== 'viewer').map((m) => ({ id: m.userId, name: m.name || m.email || '—' }));

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={c.path} className="flex flex-wrap items-center gap-1 text-sm text-ink-3">
        <Link href={`${base}/plants/${plant.id}#structure`} className="font-medium text-brand">{plant.code}</Link>
        {path.map((p) => <span key={p.id} className="flex items-center gap-1"><ChevronRight className="size-3.5" aria-hidden /><Link href={`${base}/positions/${p.id}`} className="tabular hover:text-ink">{p.code}</Link></span>)}
        <ChevronRight className="size-3.5" aria-hidden /><span className="tabular text-ink">{pos.code}</span>
      </nav>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.e && <p className="error" role="alert">{c.err[sp.e] ?? c.err.generic}</p>}

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge bg-surface-2 text-ink-2">{label}</span>
          {pos.decommissioned_at && <span className="badge bg-danger-soft text-danger">{c.decommissioned}</span>}
        </div>
        <h1 className="tabular mt-2 text-3xl font-semibold tracking-tight">{pos.code}</h1>
        {pos.name && <p className="mt-1 text-ink-2">{pos.name}</p>}
      </header>

      {sp.ook && <p className="ok" role="status">{oc.done[sp.ook]}</p>}
      {sp.oe && <p className="error" role="alert">{oc.err[sp.oe] ?? oc.err.generic}</p>}
      {me.role !== 'viewer' && !pos.decommissioned_at && (
        <div className="grid gap-3 sm:grid-cols-2">
          <details className="card p-0">
            <summary className="flex min-h-12 cursor-pointer list-none items-center px-5 font-semibold text-danger [&::-webkit-details-marker]:hidden">{oc.report}</summary>
            <div className="border-t border-line p-5"><ReportFaultForm c={oc} orgId={orgId} plantId={plant.id} positionId={pos.id} back={self} stay /></div>
          </details>
          {owner && (
            <details className="card p-0">
              <summary className="flex min-h-12 cursor-pointer list-none items-center px-5 font-semibold text-brand [&::-webkit-details-marker]:hidden">{oc.newOrder}</summary>
              <div className="border-t border-line p-5"><CreateOrderForm c={oc} orgId={orgId} back={self} plantId={plant.id} positionId={pos.id} people={assignees} /></div>
            </details>
          )}
        </div>
      )}

      {holdsUnit && (
        <section className="card p-6" aria-labelledby="cur-h">
          <h2 id="cur-h" className="flex items-center gap-2 text-lg font-semibold"><Wrench className="size-5 text-brand" aria-hidden />{c.current}</h2>
          {current?.equipment ? (
            <Link href={`${base}/equipment/${current.equipment.id}`} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4 hover:border-line-strong">
              <div>
                <div className="font-semibold">{current.equipment.equipment_models?.manufacturer} {current.equipment.equipment_models?.model}</div>
                <div className="tabular mt-0.5 text-sm text-ink-2">{current.equipment.serial ?? '—'}{current.equipment.asset_code ? ` · ${current.equipment.asset_code}` : ''}</div>
                <div className="mt-1 text-xs text-ink-3">{c.reasons[current.reason]} · {dt(current.installed_at)}</div>
              </div>
              <span className={`badge ${CONDITION_TONE[current.equipment.condition] ?? ''}`}>{c.conditions[current.equipment.condition]}</span>
            </Link>
          ) : <p className="mt-3 text-ink-2">{c.noUnit}</p>}

          {owner && !pos.decommissioned_at && (
            <div className="mt-5 space-y-3">
              {fittingModels.length === 0 ? (
                <p className="notice">{c.needModel} <Link href={`${base}/catalog`} className="font-semibold underline">{c.goCatalog}</Link></p>
              ) : (
                <>
                  <details className="rounded-xl border border-line" open={!current}>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 font-semibold text-brand [&::-webkit-details-marker]:hidden">{c.installExisting}</summary>
                    <div className="border-t border-line p-4">
                      {spares.length ? (
                        <form action={installUnit} className="grid gap-3 sm:grid-cols-2">
                          <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="positionId" value={pos.id} /><input type="hidden" name="back" value={self} />
                          <div className="sm:col-span-2"><label className="label" htmlFor="i-unit">{c.chooseUnit}</label>
                            <select id="i-unit" name="unitId" required className="input">{spares.map((u) => <option key={u.id} value={u.id}>{u.model} · {u.serial ?? u.asset_code ?? u.id.slice(0, 8)}</option>)}</select></div>
                          <div><label className="label" htmlFor="i-at">{c.at}</label><input id="i-at" name="at" type="datetime-local" className="input" /></div>
                          {current && <div><label className="label" htmlFor="i-disp">{c.replaceNote}</label><select id="i-disp" name="disposition" className="input">{Object.entries(c.dispositions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}
                          <div className="flex items-end sm:col-span-2 sm:justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{c.install}</SubmitButton></div>
                        </form>
                      ) : <p className="text-sm text-ink-2">{c.noSpares}</p>}
                    </div>
                  </details>
                  <details className="rounded-xl border border-line">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 font-semibold text-brand [&::-webkit-details-marker]:hidden">{c.installNew}</summary>
                    <div className="border-t border-line p-4"><UnitForm c={c} lang={lang} orgId={orgId} models={fittingModels} types={types} back={self} positionId={pos.id} submitLabel={c.install} disposition={!!current} /></div>
                  </details>
                  {current && (
                    <details className="rounded-xl border border-line">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 font-semibold text-danger [&::-webkit-details-marker]:hidden">{c.removeTitle}</summary>
                      <form action={removeUnit} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
                        <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="positionId" value={pos.id} /><input type="hidden" name="back" value={self} />
                        <div><label className="label" htmlFor="r-disp">{c.where}</label><select id="r-disp" name="disposition" className="input">{Object.entries(c.dispositions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                        <div><label className="label" htmlFor="r-notes">{c.fields.notes}</label><input id="r-notes" name="notes" maxLength={500} className="input" /></div>
                        <div className="flex items-end sm:col-span-2 sm:justify-end"><SubmitButton pending={c.saving} className="btn btn-danger">{c.remove}</SubmitButton></div>
                      </form>
                    </details>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      )}

      {(children.length > 0 || (owner && childKinds.length > 0)) && (
        <section className="card overflow-hidden p-0" aria-labelledby="ch-h">
          <h2 id="ch-h" className="border-b border-line px-6 py-4 text-lg font-semibold">{c.children} <span className="tabular text-sm font-normal text-ink-3">{children.length}</span></h2>
          {children.length > 0 && (
            <ul className="divide-y divide-line">
              {children.map((ch) => {
                const sub = mpptStrings.filter((s) => s.parent_id === ch.id);
                return (
                  <li key={ch.id}>
                    <Link href={`${base}/positions/${ch.id}`} className="flex min-h-12 items-center gap-3 px-6 py-2.5 hover:bg-surface-2">
                      <span className="badge bg-surface-2 text-ink-2">{ch.kind === 'device' ? typeName(typeById.get(ch.type_id ?? ''), lang) : c.kinds[ch.kind]}</span>
                      <span className="tabular flex-1 text-sm font-semibold">{ch.code}</span>
                      {ch.kind === 'string' && ch.module_count && <span className="tabular text-xs text-ink-3">{fill(c.modules, { n: String(ch.module_count) })}</span>}
                      {sub.length > 0 && <span className="tabular text-xs text-ink-3">{fill(c.strings, { n: String(sub.length) })}</span>}
                      <ChevronRight className="size-4 text-ink-3" aria-hidden />
                    </Link>
                    {sub.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5 px-6 pb-3">
                        {sub.map((s) => <li key={s.id}><Link href={`${base}/positions/${s.id}`} className="tabular inline-flex min-h-8 items-center rounded-lg border border-line px-2 text-xs hover:border-brand">{s.code.split('-').pop()} · {s.module_count ?? '—'}</Link></li>)}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {owner && childKinds.length > 0 && !pos.decommissioned_at && (
            <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
              {childKinds.map((k) => (
                <AddPositionForm key={k} c={c} lang={lang} orgId={orgId} plantId={plant.id} kind={k} parentId={pos.id} back={self}
                  label={`${c.add}: ${c.kinds[k]}`} deviceTypes={deviceTypes} moduleModels={moduleModels}
                  suggestedCode={k === 'string' ? `${pos.kind === 'mppt' ? (path.at(-1)?.code ?? pos.code) : pos.code}-S${String((pos.kind === 'mppt' ? mpptStrings.length : strings.length) + 1).padStart(2, '0')}` : k === 'mppt' ? `${pos.code}-M${String(children.filter((x) => x.kind === 'mppt').length + 1).padStart(2, '0')}` : k === 'module' ? `${pos.code}-${String(children.length + 1).padStart(2, '0')}` : undefined} />
              ))}
            </div>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className="card p-6" aria-labelledby="hist-h">
          <h2 id="hist-h" className="flex items-center gap-2 text-lg font-semibold"><History className="size-5 text-brand" aria-hidden />{c.history}</h2>
          <ol className="mt-4 space-y-3 border-l-2 border-line pl-4">
            {history.map((h) => (
              <li key={h.id} className="relative">
                <span className={`absolute top-1.5 -left-[21px] size-2.5 rounded-full ${h.removed_at ? 'bg-line-strong' : 'bg-ok'}`} aria-hidden />
                <div className="text-sm font-medium">
                  {h.equipment ? <Link href={`${base}/equipment/${h.equipment.id}`} className="hover:text-brand">{h.equipment.equipment_models?.manufacturer} {h.equipment.equipment_models?.model} · <span className="tabular">{h.equipment.serial ?? '—'}</span></Link> : '—'}
                </div>
                <div className="text-xs text-ink-3">{c.reasons[h.reason]} {dt(h.installed_at)} → {h.removed_at ? `${c.endReasons[h.end_reason ?? 'removed']} ${dt(h.removed_at)}` : c.now}{h.equipment && <span className={`badge ml-2 ${LIFECYCLE_TONE[h.equipment.lifecycle] ?? ''}`}>{c.lifecycles[h.equipment.lifecycle]}</span>}</div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {owner && (
        <details className="card p-0">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-6 font-semibold [&::-webkit-details-marker]:hidden"><Pencil className="size-4 text-brand" aria-hidden />{c.editPosition}</summary>
          <form action={updatePosition} className="grid gap-3 border-t border-line p-6 sm:grid-cols-2">
            <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="positionId" value={pos.id} />
            <div><label className="label" htmlFor="e-code">{c.fields.code}</label><input id="e-code" name="code" required defaultValue={pos.code} className="input tabular uppercase" /></div>
            <div><label className="label" htmlFor="e-name">{c.fields.name}</label><input id="e-name" name="name" defaultValue={pos.name ?? ''} className="input" /></div>
            {pos.kind === 'inverter' && <div><label className="label" htmlFor="e-kwp">{c.fields.dcKwp}</label><input id="e-kwp" name="dc_kwp" defaultValue={pos.dc_kwp != null ? formatNumber(Number(pos.dc_kwp), 'en').replace(/,/g, '') : ''} inputMode="decimal" className="input" /></div>}
            {pos.kind === 'string' && (
              <>
                <div><label className="label" htmlFor="e-mc">{c.fields.moduleCount}</label><input id="e-mc" name="module_count" type="number" min={1} max={200} defaultValue={pos.module_count ?? ''} className="input" /></div>
                <div><label className="label" htmlFor="e-dm">{c.fields.designModel}</label><select id="e-dm" name="design_model_id" defaultValue={pos.design_model_id ?? ''} className="input"><option value="">—</option>{moduleModels.map((m) => <option key={m.id} value={m.id}>{m.manufacturer} {m.model}</option>)}</select></div>
              </>
            )}
            <div className="sm:col-span-2"><label className="label" htmlFor="e-notes">{c.fields.notes}</label><textarea id="e-notes" name="notes" rows={2} defaultValue={pos.notes ?? ''} className="input" /></div>
            <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="decommission" value="1" defaultChecked={!!pos.decommissioned_at} className="size-4" />{c.decommission}</label>
            <input type="hidden" name="decommission" value="0" />
            <div className="flex justify-end gap-2 sm:col-span-2"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
          </form>
          {!history.length && !children.length && (
            <form action={deletePosition} className="flex justify-end border-t border-line px-6 py-4">
              <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="positionId" value={pos.id} /><input type="hidden" name="plantId" value={plant.id} />
              <SubmitButton pending={c.saving} className="btn btn-sm btn-danger">{c.deletePosition}</SubmitButton>
            </form>
          )}
        </details>
      )}
    </div>
  );
}
