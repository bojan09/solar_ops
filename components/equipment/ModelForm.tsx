'use client';
// New model: the spec fields follow the chosen equipment type.
import { useState } from 'react';
import type { EquipmentTypeRow } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import type { EquipmentCopy } from '@/lib/copy/equipment';
import { typeName } from '@/lib/equipment';
import { SubmitButton } from '@/components/SubmitButton';
import { SpecInputs } from './SpecInputs';
import { createModel } from '@/app/app/[orgId]/equipment/actions';

export function ModelForm({ c, lang, orgId, types, defaultType, back }: { c: EquipmentCopy; lang: Lang; orgId: string; types: EquipmentTypeRow[]; defaultType?: string; back: string }) {
  const [typeId, setTypeId] = useState(defaultType ?? types[0]?.id ?? '');
  const type = types.find((t) => t.id === typeId);
  return (
    <form action={createModel} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="back" value={back} />
      <div className="sm:col-span-2">
        <label className="label" htmlFor="m-type">{c.fields.type} *</label>
        <select id="m-type" name="type_id" className="input" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
          {types.map((t) => <option key={t.id} value={t.id}>{typeName(t, lang)}</option>)}
        </select>
      </div>
      <div><label className="label" htmlFor="m-man">{c.fields.manufacturer} *</label><input id="m-man" name="manufacturer" required maxLength={80} className="input" placeholder="Huawei" /></div>
      <div><label className="label" htmlFor="m-model">{c.fields.model} *</label><input id="m-model" name="model" required maxLength={120} className="input" placeholder="SUN2000-100KTL-M2" /></div>
      {type && <SpecInputs key={type.id} fields={type.fields} scope="model" lang={lang} idPrefix="m" />}
      <div><label className="label" htmlFor="m-wy">{c.fields.warrantyYears}</label><input id="m-wy" name="warranty_years" inputMode="decimal" className="input" /></div>
      <div className="flex items-end sm:col-span-2 sm:justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{c.newModel}</SubmitButton></div>
    </form>
  );
}
