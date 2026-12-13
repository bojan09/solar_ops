// Small "add position" form (server-rendered). Kind is fixed per button; the parent comes from the page.
import type { EquipmentCopy } from '@/lib/copy/equipment';
import type { EquipmentTypeRow, ModelRow } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import { typeName } from '@/lib/equipment';
import { SubmitButton } from '@/components/SubmitButton';
import { addPosition } from '@/app/app/[orgId]/equipment/actions';

type Props = { c: EquipmentCopy; lang: Lang; orgId: string; plantId: string; kind: string; parentId?: string | null; back: string;
  parents?: { id: string; label: string }[]; deviceTypes?: EquipmentTypeRow[]; moduleModels?: ModelRow[]; suggestedCode?: string; label: string };

export function AddPositionForm({ c, lang, orgId, plantId, kind, parentId, back, parents, deviceTypes, moduleModels, suggestedCode, label }: Props) {
  const id = `ap-${kind}`;
  return (
    <details className="card group p-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">+ {label}</summary>
      <form action={addPosition} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
        <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="plantId" value={plantId} />
        <input type="hidden" name="kind" value={kind} /><input type="hidden" name="back" value={back} />
        {parentId !== undefined && <input type="hidden" name="parent_id" value={parentId ?? ''} />}
        {parents && (
          <div className="sm:col-span-2">
            <label className="label" htmlFor={`${id}-parent`}>{c.fields.parent}</label>
            <select id={`${id}-parent`} name="parent_id" className="input"><option value="">{c.root}</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          </div>
        )}
        <div><label className="label" htmlFor={`${id}-code`}>{c.fields.code} *</label><input id={`${id}-code`} name="code" required maxLength={40} defaultValue={suggestedCode} className="input tabular uppercase" autoComplete="off" /></div>
        <div><label className="label" htmlFor={`${id}-name`}>{c.fields.name}</label><input id={`${id}-name`} name="name" maxLength={120} className="input" /></div>
        {kind === 'device' && deviceTypes && (
          <div><label className="label" htmlFor={`${id}-type`}>{c.fields.type} *</label>
            <select id={`${id}-type`} name="type_id" required className="input">{deviceTypes.map((t) => <option key={t.id} value={t.id}>{typeName(t, lang)}</option>)}</select></div>
        )}
        {kind === 'inverter' && <div><label className="label" htmlFor={`${id}-kwp`}>{c.fields.dcKwp}</label><input id={`${id}-kwp`} name="dc_kwp" inputMode="decimal" className="input" /></div>}
        {kind === 'string' && (
          <>
            <div><label className="label" htmlFor={`${id}-mc`}>{c.fields.moduleCount}</label><input id={`${id}-mc`} name="module_count" type="number" min={1} max={200} className="input" /></div>
            <div><label className="label" htmlFor={`${id}-dm`}>{c.fields.designModel}</label>
              <select id={`${id}-dm`} name="design_model_id" className="input"><option value="">—</option>{moduleModels?.map((m) => <option key={m.id} value={m.id}>{m.manufacturer} {m.model}</option>)}</select></div>
          </>
        )}
        <div className="flex items-end sm:col-span-2 sm:justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{c.add}</SubmitButton></div>
      </form>
    </details>
  );
}
