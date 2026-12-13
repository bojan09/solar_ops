import type { OpsCopy } from '@/lib/copy/ops';
import { SubmitButton } from '@/components/SubmitButton';
import { createWorkOrder } from '@/app/app/[orgId]/ops/actions';

type Props = { c: OpsCopy; orgId: string; back: string; plants?: { id: string; code: string; name: string }[]; plantId?: string; positionId?: string; faultIds?: string[];
  people: { id: string; name: string }[]; defaults?: { title?: string; description?: string } };

// Owner: new work order. Priority empty = suggested from the estimated loss (and the linked faults' severity).
export function CreateOrderForm({ c, orgId, back, plants, plantId, positionId, faultIds = [], people, defaults = {} }: Props) {
  return (
    <form action={createWorkOrder} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="back" value={back} />
      {faultIds.map((f) => <input key={f} type="hidden" name="faultIds" value={f} />)}
      {plantId ? <input type="hidden" name="plantId" value={plantId} /> : (
        <div><label className="label" htmlFor="wo-plant">{c.fields.plant} *</label>
          <select id="wo-plant" name="plantId" required className="input">{plants?.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></div>
      )}
      {positionId ? <input type="hidden" name="positionId" value={positionId} /> : (
        <div><label className="label" htmlFor="wo-pos">{c.fields.position}</label><input id="wo-pos" name="position" className="input tabular uppercase" autoComplete="off" /></div>
      )}
      <div className="sm:col-span-2"><label className="label" htmlFor="wo-title">{c.fields.title} *</label><input id="wo-title" name="title" required minLength={3} maxLength={160} defaultValue={defaults.title} className="input" /></div>
      <div><label className="label" htmlFor="wo-type">{c.fields.type}</label><select id="wo-type" name="type" className="input">{Object.entries(c.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label className="label" htmlFor="wo-pri">{c.fields.priority}</label><select id="wo-pri" name="priority" className="input"><option value="">{c.suggested.replace(': {p}', '')}</option>{Object.entries(c.priorities).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label className="label" htmlFor="wo-ass">{c.fields.assignee}</label><select id="wo-ass" name="assignee" className="input"><option value="">{c.unassigned}</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div><label className="label" htmlFor="wo-due">{c.fields.due}</label><input id="wo-due" name="due" type="date" className="input" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="wo-desc">{c.fields.description}</label><textarea id="wo-desc" name="description" rows={3} maxLength={4000} defaultValue={defaults.description} className="input" /></div>
      <div className="flex justify-end sm:col-span-2"><SubmitButton pending={c.saving} className="btn btn-primary">{c.createOrder}</SubmitButton></div>
    </form>
  );
}
