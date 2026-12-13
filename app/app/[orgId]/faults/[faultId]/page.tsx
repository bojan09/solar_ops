import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { FAULT_TONE, SEVERITY_TONE, opsCopy } from '@/lib/copy/ops';
import { currentUser } from '@/lib/supabase/server';
import { faultIn, membershipIn, peopleOf, teamOf } from '@/lib/data';
import { fmtDateTime } from '@/lib/dates';
import { SubmitButton } from '@/components/SubmitButton';
import { Attachments } from '@/components/attachments/Attachments';
import { CreateOrderForm } from '@/components/ops/CreateOrderForm';
import { setFaultStatus } from '../../ops/actions';

export async function generateMetadata({ params }: { params: Promise<{ orgId: string; faultId: string }> }): Promise<Metadata> {
  const { orgId, faultId } = await params;
  const f = await faultIn(orgId, faultId);
  return { title: f ? `${f.number} · ${f.title}` : 'Fault' };
}

export default async function FaultPage({ params, searchParams }: { params: Promise<{ orgId: string; faultId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId, faultId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const f = await faultIn(orgId, faultId);
  if (!f) notFound();
  const { lang } = await getDict();
  const c = opsCopy(lang);
  const owner = me.role === 'owner';
  const [people, team] = await Promise.all([peopleOf(orgId), owner ? teamOf(orgId) : Promise.resolve([])]);
  const assignees = team.filter((m) => m.status === 'active' && m.role !== 'viewer').map((m) => ({ id: m.userId, name: m.name || m.email || '—' }));
  const open = ['new', 'triaged'].includes(f.status);
  const dt = fmtDateTime(lang);
  const self = `/app/${orgId}/faults/${f.id}`;
  const okMsg = sp.ook ? c.done[sp.ook] : null;
  return (
    <div className="flex flex-col gap-6">
      <Link href={`/app/${orgId}/faults`} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.faults}</Link>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.oe && <p className="error" role="alert">{c.err[sp.oe] ?? c.err.generic}</p>}
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-sm font-semibold text-ink-3">{f.number}</span>
          <span className={`badge ${SEVERITY_TONE[f.severity]}`}>{c.severities[f.severity]}</span>
          <span className={`badge ${FAULT_TONE[f.status]}`}>{c.faultStatuses[f.status]}</span>
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{f.title}</h1>
      </header>
      <section className="card space-y-3 p-6">
        <p className="flex items-center gap-1.5 text-sm text-ink-2"><MapPin className="size-4" aria-hidden />
          <Link href={`/app/${orgId}/plants/${f.plant_id}`} className="font-medium text-brand">{f.plants?.code} · {f.plants?.name}</Link>
          {f.position_id && <> · <Link href={`/app/${orgId}/positions/${f.position_id}`} className="tabular font-medium text-brand">{f.positions?.code}</Link></>}
        </p>
        {f.description && <p className="whitespace-pre-line">{f.description}</p>}
        <p className="text-xs text-ink-3">{c.fields.reported}: {dt(f.reported_at)} · {f.reported_by ? people.get(f.reported_by) : '—'}</p>
        {f.work_order_id && <p><Link href={`/app/${orgId}/work-orders/${f.work_order_id}`} className="font-semibold text-brand">{f.work_orders?.number} →</Link></p>}
        {f.close_note && <p className="text-sm text-ink-2">{f.close_note}</p>}
      </section>
      <Attachments orgId={orgId} kind="fault" ownerId={f.id} lang={lang} canUpload={me.role !== 'viewer'} userId={user.id} isOwner={owner} back={self} />
      {owner && open && (
        <>
          <section className="card p-6" aria-labelledby="toorder">
            <h2 id="toorder" className="text-lg font-semibold">{c.actions.toOrder}</h2>
            <div className="mt-4"><CreateOrderForm c={c} orgId={orgId} back={self} plantId={f.plant_id} positionId={f.position_id ?? undefined} faultIds={[f.id]} people={assignees} defaults={{ title: f.title, description: f.description ?? undefined }} /></div>
          </section>
          <div className="flex flex-wrap gap-3">
            {f.status === 'new' && (
              <form action={setFaultStatus}><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="faultId" value={f.id} /><input type="hidden" name="status" value="triaged" />
                <SubmitButton pending={c.saving} className="btn">{c.actions.triage}</SubmitButton></form>
            )}
            <details className="card p-0">
              <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 text-sm font-semibold text-danger [&::-webkit-details-marker]:hidden">{c.actions.dismiss}</summary>
              <form action={setFaultStatus} className="flex flex-wrap gap-2 border-t border-line p-4"><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="faultId" value={f.id} /><input type="hidden" name="status" value="dismissed" />
                <input name="note" className="input min-w-56 flex-1" placeholder={c.dismissHint} aria-label={c.dismissHint} />
                <SubmitButton pending={c.saving} className="btn btn-danger">{c.actions.dismiss}</SubmitButton></form>
            </details>
          </div>
        </>
      )}
    </div>
  );
}
