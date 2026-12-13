'use client';
// New unit (optionally installed straight into a position): the per-unit fields follow the chosen model's type.
import { useState } from 'react';
import type { EquipmentTypeRow, ModelRow } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import type { EquipmentCopy } from '@/lib/copy/equipment';
import { SubmitButton } from '@/components/SubmitButton';
import { SpecInputs } from './SpecInputs';
import { createUnit } from '@/app/app/[orgId]/equipment/actions';

type Props = { c: EquipmentCopy; lang: Lang; orgId: string; models: ModelRow[]; types: EquipmentTypeRow[]; back: string; positionId?: string; submitLabel: string; disposition?: boolean };

export function UnitForm({ c, lang, orgId, models, types, back, positionId, submitLabel, disposition }: Props) {
  const [modelId, setModelId] = useState(models[0]?.id ?? '');
  const model = models.find((m) => m.id === modelId);
  const type = types.find((t) => t.id === model?.type_id);
  return (
    <form action={createUnit} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="back" value={back} />
      {positionId && <input type="hidden" name="positionId" value={positionId} />}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="u-model">{c.fields.model} *</label>
        <select id="u-model" name="model_id" className="input" value={modelId} onChange={(e) => setModelId(e.target.value)}>
          {models.map((m) => <option key={m.id} value={m.id}>{m.manufacturer} {m.model}</option>)}
        </select>
      </div>
      <div><label className="label" htmlFor="u-serial">{c.fields.serial}</label><input id="u-serial" name="serial" maxLength={80} className="input tabular" autoComplete="off" /></div>
      <div><label className="label" htmlFor="u-asset">{c.fields.assetCode}</label><input id="u-asset" name="asset_code" maxLength={40} className="input tabular uppercase" autoComplete="off" /></div>
      <div><label className="label" htmlFor="u-pd">{c.fields.purchaseDate}</label><input id="u-pd" name="purchase_date" type="date" className="input" /></div>
      <div><label className="label" htmlFor="u-wu">{c.fields.warrantyUntil}</label><input id="u-wu" name="warranty_until" type="date" className="input" /></div>
      {type && <SpecInputs key={type.id} fields={type.fields} scope="unit" lang={lang} idPrefix="u" />}
      {disposition && (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="u-disp">{c.replaceNote}</label>
          <select id="u-disp" name="disposition" className="input">{Object.entries(c.dispositions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
      )}
      <div className="flex items-end sm:col-span-2 sm:justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{submitLabel}</SubmitButton></div>
    </form>
  );
}
