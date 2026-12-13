import type { OpsCopy } from '@/lib/copy/ops';
import { SubmitButton } from '@/components/SubmitButton';
import { reportFault } from '@/app/app/[orgId]/ops/actions';

// Report a fault. From a position page the plant and position are fixed; elsewhere the plant is chosen and the
// position typed as a code (optional).
export function ReportFaultForm({ c, orgId, plants, plantId, positionId, back, stay }: { c: OpsCopy; orgId: string; plants?: { id: string; code: string; name: string }[]; plantId?: string; positionId?: string; back: string; stay?: boolean }) {
  return (
    <form action={reportFault} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="back" value={back} />
      {stay && <input type="hidden" name="stay" value="1" />}
      {plantId ? <input type="hidden" name="plantId" value={plantId} /> : (
        <div><label className="label" htmlFor="rf-plant">{c.fields.plant} *</label>
          <select id="rf-plant" name="plantId" required className="input">{plants?.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></div>
      )}
      {positionId ? <input type="hidden" name="positionId" value={positionId} /> : (
        <div><label className="label" htmlFor="rf-pos">{c.fields.position}</label><input id="rf-pos" name="position" className="input tabular uppercase" autoComplete="off" aria-describedby="rf-pos-h" />
          <p id="rf-pos-h" className="mt-1 text-xs text-ink-3">{c.fields.positionHint}</p></div>
      )}
      <div className="sm:col-span-2"><label className="label" htmlFor="rf-title">{c.fields.title} *</label><input id="rf-title" name="title" required minLength={3} maxLength={160} className="input" /></div>
      <div><label className="label" htmlFor="rf-sev">{c.fields.severity}</label>
        <select id="rf-sev" name="severity" defaultValue="major" className="input">{Object.entries(c.severities).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="rf-desc">{c.fields.description}</label><textarea id="rf-desc" name="description" rows={3} maxLength={4000} className="input" /></div>
      <div className="flex justify-end sm:col-span-2"><SubmitButton pending={c.saving} className="btn btn-primary">{c.report}</SubmitButton></div>
    </form>
  );
}
