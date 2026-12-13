import type { ContactRow } from '@/lib/database.types';
import type { ContactsCopy } from '@/lib/copy/contacts';
import { SubmitButton } from '@/components/SubmitButton';
import { saveContact } from '@/app/app/[orgId]/contacts/actions';

export function ContactForm({ c, orgId, plants, x, back, idPrefix = 'ct' }: { c: ContactsCopy; orgId: string; plants: { id: string; code: string; name: string }[]; x?: ContactRow; back: string; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const some = !!x?.plant_ids.length;
  return (
    <form action={saveContact} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="back" value={back} />
      {x && <input type="hidden" name="contactId" value={x.id} />}
      <div><label className="label" htmlFor={id('kind')}>{c.fields.kind}</label><select id={id('kind')} name="kind" defaultValue={x?.kind ?? 'service'} className="input">{Object.entries(c.kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label className="label" htmlFor={id('name')}>{c.fields.name} *</label><input id={id('name')} name="name" required minLength={2} maxLength={120} defaultValue={x?.name ?? ''} className="input" /></div>
      <div><label className="label" htmlFor={id('org')}>{c.fields.organisation}</label><input id={id('org')} name="organisation" maxLength={120} defaultValue={x?.organisation ?? ''} className="input" /></div>
      <div><label className="label" htmlFor={id('phone')}>{c.fields.phone}</label><input id={id('phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={x?.phone ?? ''} className="input tabular" placeholder="+389 70 000 000" /></div>
      <div><label className="label" htmlFor={id('phone2')}>{c.fields.phone2}</label><input id={id('phone2')} name="phone2" type="tel" inputMode="tel" defaultValue={x?.phone2 ?? ''} className="input tabular" /></div>
      <div><label className="label" htmlFor={id('email')}>{c.fields.email}</label><input id={id('email')} name="email" type="email" inputMode="email" defaultValue={x?.email ?? ''} className="input" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor={id('notes')}>{c.fields.notes}</label><textarea id={id('notes')} name="notes" rows={2} maxLength={2000} defaultValue={x?.notes ?? ''} className="input" /></div>
      <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="emergency" value="1" defaultChecked={x?.emergency} className="size-4" />{c.fields.emergency}</label>
      {plants.length > 0 && (
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="label">{c.fields.plants}</legend>
          <label className="flex min-h-9 items-center gap-2 text-sm"><input type="radio" name="scope" value="all" defaultChecked={!some} className="size-4" />{c.allPlants}</label>
          <label className="flex min-h-9 items-center gap-2 text-sm"><input type="radio" name="scope" value="some" defaultChecked={some} className="size-4" />{c.onlyPlants}</label>
          <div className="flex flex-wrap gap-2 pl-6">
            {plants.map((p) => <label key={p.id} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line px-2.5 text-sm"><input type="checkbox" name="plant_ids" value={p.id} defaultChecked={x?.plant_ids.includes(p.id)} className="size-4" /><span className="tabular">{p.code}</span> {p.name}</label>)}
          </div>
        </fieldset>
      )}
      <div className="flex justify-end sm:col-span-2"><SubmitButton pending={c.saving} className="btn btn-primary">{x ? c.save : c.add}</SubmitButton></div>
    </form>
  );
}
