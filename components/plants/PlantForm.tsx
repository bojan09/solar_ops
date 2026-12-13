'use client';
// Create / edit a plant. Errors come back from the server action with the submitted values, so nothing typed is lost.
import { useActionState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { savePlant, type PlantFormState } from '@/app/app/[orgId]/plants/actions';
import { PLANT_STATUSES, MOUNTINGS, type PlantInput } from '@/lib/plants';
import type { PlantsCopy } from '@/lib/copy/plants';
import { LocationPicker } from './LocationPicker';

type Props = { c: PlantsCopy; orgId: string; plantId?: string; initial?: Partial<PlantInput>; cancelHref: string };

export function PlantForm({ c, orgId, plantId, initial = {}, cancelHref }: Props) {
  const [state, action, pending] = useActionState<PlantFormState, FormData>(savePlant, { errors: {}, values: null, seq: 0 });
  const v = state.values ?? initial;
  const e = state.errors;
  const err = (k: keyof typeof e) => (e[k] ? <p id={`${k}-err`} className="mt-1.5 text-sm text-danger" role="alert">{c.err[e[k]!] ?? c.err.generic}</p> : null);
  const desc = (k: keyof typeof e, hint?: string) => [e[k] ? `${k}-err` : '', hint ?? ''].filter(Boolean).join(' ') || undefined;
  const field = (name: keyof PlantInput, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} className="input" defaultValue={(v[name] as string | number | null | undefined) ?? ''} aria-invalid={!!e[name]} aria-describedby={desc(name)} {...extra} />
      {err(name)}
    </div>
  );

  return (
    <form key={state.seq} action={action} className="space-y-6" noValidate>
      <input type="hidden" name="orgId" value={orgId} />
      {plantId && <input type="hidden" name="plantId" value={plantId} />}
      {e.form && <p className="error" role="alert">{c.err[e.form] ?? c.err.generic}</p>}

      <fieldset className="card space-y-4 p-6">
        <legend className="sr-only">{c.sections.basics}</legend>
        <h2 className="text-lg font-semibold">{c.sections.basics}</h2>
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <div>
            <label className="label" htmlFor="f-code">{c.fields.code} *</label>
            <input id="f-code" name="code" className="input tabular uppercase" required maxLength={12} autoCapitalize="characters" autoComplete="off" defaultValue={v.code ?? ''} aria-invalid={!!e.code} aria-describedby={desc('code', 'code-hint')} />
            <p id="code-hint" className="mt-1.5 text-xs text-ink-3">{c.fields.codeHint}</p>
            {err('code')}
          </div>
          {field('name', `${c.fields.name} *`, { required: true, maxLength: 120 })}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="f-status">{c.fields.status}</label>
            <select id="f-status" name="status" className="input" defaultValue={v.status ?? 'operational'}>
              {PLANT_STATUSES.map((s) => <option key={s} value={s}>{c.statuses[s]}</option>)}
            </select>
          </div>
          {field('commissioned_on', c.fields.commissioned_on, { type: 'date' })}
          <div>
            <label className="label" htmlFor="f-mounting">{c.fields.mounting}</label>
            <select id="f-mounting" name="mounting" className="input" defaultValue={v.mounting ?? ''}>
              <option value="">{c.notSet}</option>
              {MOUNTINGS.map((m) => <option key={m} value={m}>{c.mountings[m]}</option>)}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="card space-y-4 p-6">
        <legend className="sr-only">{c.sections.location}</legend>
        <h2 className="text-lg font-semibold">{c.sections.location}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('city', c.fields.city, { maxLength: 80, autoComplete: 'address-level2' })}
          {field('address', c.fields.address, { maxLength: 200, autoComplete: 'street-address' })}
        </div>
        <LocationPicker c={c.pick} attribution={c.attribution} initial={v.lat != null && v.lng != null ? { lat: Number(v.lat), lng: Number(v.lng) } : null} />
        {err('lat')}
      </fieldset>

      <fieldset className="card space-y-4 p-6">
        <legend className="sr-only">{c.sections.technical}</legend>
        <h2 className="text-lg font-semibold">{c.sections.technical}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {field('dc_kwp', c.fields.dc_kwp, { inputMode: 'decimal' })}
          {field('ac_kw', c.fields.ac_kw, { inputMode: 'decimal' })}
          {field('export_limit_kw', c.fields.export_limit_kw, { inputMode: 'decimal' })}
        </div>
        <h3 className="pt-2 font-semibold">{c.sections.grid}</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {field('grid_point', c.fields.grid_point, { maxLength: 120 })}
          {field('voltage_level', c.fields.voltage_level, { maxLength: 40, placeholder: 'СН 10 kV' })}
          {field('dso', c.fields.dso, { maxLength: 80, placeholder: 'ЕВН' })}
        </div>
        <div>
          <label className="label" htmlFor="f-description">{c.fields.description}</label>
          <textarea id="f-description" name="description" rows={3} maxLength={2000} className="input" defaultValue={v.description ?? ''} />
        </div>
      </fieldset>

      <div className="sticky bottom-20 z-10 flex justify-end gap-2 rounded-2xl border border-line bg-surface/90 p-3 shadow-md backdrop-blur lg:bottom-4">
        <Link href={cancelHref} className="btn">{c.cancel}</Link>
        <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending}>
          {pending ? <><Loader2 className="size-4 animate-spin" aria-hidden />{c.saving}</> : c.save}
        </button>
      </div>
    </form>
  );
}
