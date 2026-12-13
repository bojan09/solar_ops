// Inputs for a type's spec fields of one scope (model or unit). Names are spec_<key>.
import type { FieldDef } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import { fieldLabel } from '@/lib/equipment';

export function SpecInputs({ fields, scope, lang, values = {}, idPrefix }: { fields: FieldDef[]; scope: 'model' | 'unit'; lang: Lang; values?: Record<string, unknown>; idPrefix: string }) {
  const list = fields.filter((f) => f.scope === scope);
  if (!list.length) return null;
  return (
    <>
      {list.map((f) => {
        const id = `${idPrefix}-${f.key}`;
        const label = `${fieldLabel(f, lang)}${f.unit ? ` (${f.unit})` : ''}${f.required ? ' *' : ''}`;
        const v = values[f.key] == null ? '' : String(values[f.key]);
        return (
          <div key={f.key}>
            <label className="label" htmlFor={id}>{label}</label>
            {f.type === 'select' ? (
              <select id={id} name={`spec_${f.key}`} className="input" defaultValue={v} required={f.required}>
                <option value="">—</option>{(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input id={id} name={`spec_${f.key}`} className="input" defaultValue={v} required={f.required}
                type={f.type === 'date' ? 'date' : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} maxLength={200} />
            )}
          </div>
        );
      })}
    </>
  );
}
