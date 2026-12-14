'use client';
// "Create structure" for an empty plant: live count of what will be created before anything is saved.
import { useState } from 'react';
import { fill } from '@/lib/fill';
import type { EquipmentCopy } from '@/lib/copy/equipment';
import { SubmitButton } from '@/components/SubmitButton';
import { generateStructure } from '@/app/app/[orgId]/equipment/actions';

export function GenerateForm({ c, orgId, plantId, moduleModels }: { c: EquipmentCopy; orgId: string; plantId: string; moduleModels: { id: string; label: string }[] }) {
  const [v, setV] = useState({ blocks: 2, inverters: 4, mppts: 4, strings: 2, modules: 26 });
  const n = (k: keyof typeof v) => Math.max(0, Number(v[k]) || 0);
  const b = Math.max(n('blocks'), 1); const inv = b * Math.max(n('inverters'), 1);
  const mp = inv * n('mppts'); const str = inv * Math.max(n('mppts'), 1) * n('strings');
  const total = (n('blocks') ? n('blocks') : 0) + inv + mp + str;
  // Labels stay on one line so the inputs line up; explanations go under the input.
  const input = (k: keyof typeof v, label: string, min: number, max: number, hint?: string) => (
    <div>
      <label className="label truncate" htmlFor={`g-${k}`} title={label}>{label}</label>
      <input id={`g-${k}`} name={k} type="number" inputMode="numeric" min={min} max={max} required className="input tabular" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} aria-describedby={hint ? `g-${k}-h` : undefined} />
      {hint && <p id={`g-${k}-h`} className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
  return (
    <form action={generateStructure} className="space-y-4">
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="plantId" value={plantId} />
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {input('blocks', c.gen.blocks, 0, 26, c.gen.blocksHint)}
        {input('inverters', c.gen.inverters, 1, 200)}
        {input('mppts', c.gen.mppts, 0, 30, c.gen.mpptsHint)}
        {input('strings', c.gen.strings, 0, 40)}
        {input('modules', c.gen.modules, 1, 200)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="g-model">{c.gen.moduleModel}</label>
          <select id="g-model" name="module_model" className="input" defaultValue={moduleModels[0]?.id ?? ''} aria-describedby="g-model-h">
            <option value="">{c.gen.none}</option>
            {moduleModels.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
          <p id="g-model-h" className="mt-1 text-xs text-ink-3">{c.gen.moduleModelHint}</p>
        </div>
        <div>
          <label className="label" htmlFor="g-kwp">{c.gen.inverterKwp}</label>
          <input id="g-kwp" name="inverter_kwp" inputMode="decimal" className="input" aria-describedby="g-kwp-h" />
          <p id="g-kwp-h" className="mt-1 text-xs text-ink-3">{c.gen.inverterKwpHint}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="tabular text-sm text-ink-2" aria-live="polite">{fill(c.gen.preview, { n: String(total) })}</p>
        <SubmitButton pending={c.gen.running} className="btn btn-primary">{c.gen.run}</SubmitButton>
      </div>
    </form>
  );
}
