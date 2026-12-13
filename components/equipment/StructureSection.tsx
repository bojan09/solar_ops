// Plant page: structure totals + tree (blocks → inverters, devices) with the unit installed in each position.
// Strings and panels are shown as counts; the inverter page lists them.
import Link from 'next/link';
import { Boxes, ChevronRight, Cpu, FileSpreadsheet, Gauge, Layers, PlugZap, Sun } from 'lucide-react';
import { fill, type Lang } from '@/lib/i18n';
import { formatNumber } from '@/lib/format';
import { CONDITION_DOT, typeName } from '@/lib/equipment';
import type { EquipmentCopy } from '@/lib/copy/equipment';
import type { EquipmentTypeRow, ModelRow, PlantTotals, TreeRow } from '@/lib/database.types';
import { GenerateForm } from './GenerateForm';
import { AddPositionForm } from './AddPositionForm';

type Props = { importLabel: string; c: EquipmentCopy; lang: Lang; orgId: string; plant: { id: string; code: string }; owner: boolean; tree: TreeRow[]; totals: PlantTotals | null; types: EquipmentTypeRow[]; models: ModelRow[]; ok?: string; error?: string; generated?: string };

export function StructureSection({ importLabel, c, lang, orgId, plant, owner, tree, totals, types, models, error, generated }: Props) {
  const base = `/app/${orgId}`;
  const back = `${base}/plants/${plant.id}#structure`;
  const blocks = tree.filter((r) => r.kind === 'block');
  const inverters = tree.filter((r) => r.kind === 'inverter');
  const devices = tree.filter((r) => r.kind === 'device');
  const typeById = new Map(types.map((t) => [t.id, t]));
  const moduleTypeIds = new Set(types.filter((t) => t.position_kind === 'module').map((t) => t.id));
  const moduleModels = models.filter((m) => moduleTypeIds.has(m.type_id));
  const deviceTypes = types.filter((t) => t.position_kind === 'device');
  const n = (v: number, d: 'auto' | number = 'auto') => formatNumber(Number(v), lang, d);
  const groups = blocks.length ? [...blocks.map((b) => ({ block: b, items: inverters.filter((i) => i.parent_id === b.id) })), { block: null, items: inverters.filter((i) => !i.parent_id) }] : [{ block: null, items: inverters }];

  const invRow = (r: TreeRow) => (
    <li key={r.id}>
      <Link href={`${base}/positions/${r.id}`} className={`flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface-2 ${r.decommissioned_at ? 'opacity-50' : ''}`}>
        <span className={`size-2.5 shrink-0 rounded-full ${r.equipment_id ? CONDITION_DOT[r.condition ?? 'ok'] : 'border border-line-strong'}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="tabular block truncate text-sm font-semibold">{r.code}</span>
          <span className="block truncate text-xs text-ink-3">{r.equipment_id ? `${r.manufacturer} ${r.model} · ${r.serial ?? '—'}` : c.emptySlot}</span>
        </span>
        <span className="tabular hidden text-xs text-ink-3 sm:block">{fill(c.strings, { n: String(r.strings) })} · {fill(c.modules, { n: n(r.modules) })}</span>
        <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
      </Link>
    </li>
  );

  return (
    <section id="structure" className="scroll-mt-20 space-y-4" aria-labelledby="structure-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="structure-h" className="text-xl font-semibold">{c.structure}</h2>
          <p className="mt-1 text-sm text-ink-2">{c.structureLead}</p>
        </div>
        {owner && <Link href={`${base}/plants/${plant.id}/import`} className="btn"><FileSpreadsheet className="size-4" aria-hidden />{importLabel}</Link>}
      </div>
      {generated && <p className="ok" role="status">{fill(c.generated, { n: generated })}</p>}
      {error && <p className="error" role="alert">{c.err[error] ?? c.err.generic}</p>}

      {totals && tree.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            [Cpu, c.totals.inverters, n(totals.inverters)], [Layers, c.totals.strings, n(totals.strings)], [Sun, c.totals.modules, n(totals.modules)],
            [Gauge, c.totals.dc, `${n(totals.dc_kwp)} kWp`], [PlugZap, c.totals.ac, `${n(totals.ac_kw)} kW`], [Boxes, c.totals.installed, `${n(totals.installed)}${totals.empty_inverters ? ` · ${n(totals.empty_inverters)} ${c.emptySlot.toLowerCase()}` : ''}`],
          ].map(([Icon, k, v]) => {
            const I = Icon as typeof Cpu;
            return (
              <div key={k as string} className="card p-4">
                <dt className="flex items-center gap-1.5 text-xs text-ink-3"><I className="size-3.5" aria-hidden />{k as string}</dt>
                <dd className="tabular mt-1 text-lg font-semibold">{v as string}</dd>
              </div>
            );
          })}
        </dl>
      )}

      {tree.length === 0 ? (
        <div className="card p-6">
          <p className="font-semibold">{c.emptyStructure}</p>
          {owner ? (<><p className="mt-1 mb-5 text-sm text-ink-2">{c.generateLead}</p><GenerateForm c={c} orgId={orgId} plantId={plant.id} moduleModels={moduleModels.map((m) => ({ id: m.id, label: `${m.manufacturer} ${m.model}` }))} /></>)
            : <p className="mt-1 text-sm text-ink-2">{c.emptyStructureViewer}</p>}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.filter((g) => g.block || g.items.length).map((g) => (
            <div key={g.block?.id ?? 'root'} className="card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                {g.block ? <Link href={`${base}/positions/${g.block.id}`} className="font-semibold hover:text-brand">{g.block.name || g.block.code} <span className="tabular text-xs font-normal text-ink-3">{g.block.code}</span></Link> : <span className="font-semibold">{c.kindsPlural.inverter}</span>}
                <span className="tabular text-xs text-ink-3">{g.items.length}</span>
              </div>
              <ul className="divide-y divide-line">{g.items.map(invRow)}</ul>
            </div>
          ))}
          {devices.length > 0 && (
            <div className="card overflow-hidden p-0">
              <div className="border-b border-line px-4 py-3 font-semibold">{c.kindsPlural.device}</div>
              <ul className="divide-y divide-line">
                {devices.map((r) => (
                  <li key={r.id}>
                    <Link href={`${base}/positions/${r.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface-2">
                      <span className={`size-2.5 shrink-0 rounded-full ${r.equipment_id ? CONDITION_DOT[r.condition ?? 'ok'] : 'border border-line-strong'}`} aria-hidden />
                      <span className="min-w-0 flex-1"><span className="tabular block text-sm font-semibold">{r.code}</span><span className="block truncate text-xs text-ink-3">{typeName(typeById.get(r.type_id ?? ''), lang)}{r.equipment_id ? ` · ${r.manufacturer} ${r.model}` : ` · ${c.emptySlot}`}</span></span>
                      <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {owner && tree.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-3">
          <AddPositionForm c={c} lang={lang} orgId={orgId} plantId={plant.id} kind="block" parentId={null} back={back} label={c.addBlock} suggestedCode={`${plant.code}-${String.fromCharCode(65 + blocks.length)}`} />
          <AddPositionForm c={c} lang={lang} orgId={orgId} plantId={plant.id} kind="inverter" back={back} label={c.addInverter} parents={blocks.map((b) => ({ id: b.id, label: `${b.code}${b.name ? ` · ${b.name}` : ''}` }))} />
          <AddPositionForm c={c} lang={lang} orgId={orgId} plantId={plant.id} kind="device" back={back} label={c.addDevice} parents={[...blocks, ...inverters].map((b) => ({ id: b.id, label: b.code }))} deviceTypes={deviceTypes} />
        </div>
      )}
    </section>
  );
}
