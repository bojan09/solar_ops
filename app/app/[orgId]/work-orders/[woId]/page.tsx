import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarClock, Coins, MapPin, MessageSquare, User, Wrench } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { fill } from '@/lib/fill';
import { FAULT_TONE, PRIORITY_TONE, SEVERITY_TONE, WO_TONE, opsCopy } from '@/lib/copy/ops';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, orderIn, peopleOf, teamOf, woMoney } from '@/lib/data';
import { fmtDate, fmtDateTime, todayIso } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { SubmitButton } from '@/components/SubmitButton';
import { Attachments } from '@/components/attachments/Attachments';
import { woAssign, woComment, woTransition } from '../../ops/actions';

export async function generateMetadata({ params }: { params: Promise<{ orgId: string; woId: string }> }): Promise<Metadata> {
  const { orgId, woId } = await params;
  const r = await orderIn(orgId, woId);
  return { title: r ? `${r.wo.number} · ${r.wo.title}` : 'Work order' };
}

// Moves the current user may make (the database checks the same rules).
function moves(status: string, owner: boolean, mine: boolean): string[] {
  const out: string[] = [];
  if (mine || owner) {
    if (status === 'assigned') out.push('accepted', 'in_progress');
    if (status === 'accepted') out.push('in_progress');
    if (status === 'in_progress') out.push('completed', 'paused');
    if (status === 'paused') out.push('in_progress');
  }
  if (owner && status === 'completed') out.push('closed', 'reopen');
  return out;
}

export default async function OrderPage({ params, searchParams }: { params: Promise<{ orgId: string; woId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId, woId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const r = await orderIn(orgId, woId);
  if (!r) notFound();
  const { wo, events, faults } = r;
  const { lang } = await getDict();
  const c = opsCopy(lang);
  const owner = me.role === 'owner';
  const mine = wo.assignee_id === user.id && me.role !== 'viewer';
  const [people, team, lossMkd] = await Promise.all([peopleOf(orgId), owner ? teamOf(orgId) : Promise.resolve([]), owner ? woMoney(orgId, wo.id) : Promise.resolve(null)]);
  const assignees = team.filter((m) => m.status === 'active' && m.role !== 'viewer').map((m) => ({ id: m.userId, name: m.name || m.email || '—' }));
  const d = fmtDate(lang); const dt = fmtDateTime(lang);
  const overdue = !!wo.due_date && wo.due_date < todayIso() && !['completed', 'closed', 'cancelled'].includes(wo.status);
  const self = `/app/${orgId}/work-orders/${wo.id}`;
  const okMsg = sp.ook ? c.done[sp.ook] : null;
  const allowed = moves(wo.status, owner, mine);
  const hidden = (to: string) => (<><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="woId" value={wo.id} /><input type="hidden" name="to" value={to} /><input type="hidden" name="back" value={self} /></>);

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/app/${orgId}/work-orders`} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.orders}</Link>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.oe && <p className="error" role="alert">{c.err[sp.oe] ?? c.err.generic}</p>}
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-sm font-semibold text-ink-3">{wo.number}</span>
          <span className={`badge ${PRIORITY_TONE[wo.priority]}`}>{c.priorities[wo.priority]}</span>
          <span className={`badge ${WO_TONE[wo.status]}`}>{c.statuses[wo.status]}</span>
          <span className="badge bg-surface-2 text-ink-2">{c.types[wo.type]}</span>
          {overdue && <span className="badge bg-danger-soft text-danger">{c.overdue}</span>}
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{wo.title}</h1>
      </header>

      {allowed.length > 0 && (
        <section className="card space-y-3 p-5" aria-label={c.statuses[wo.status]}>
          <div className="flex flex-wrap gap-2">
            {allowed.filter((to) => to !== 'completed').map((to) => (
              <form key={to} action={woTransition}>{hidden(to === 'reopen' ? 'in_progress' : to)}
                <SubmitButton pending={c.saving} className={`btn ${to === 'in_progress' || to === 'accepted' || to === 'closed' ? 'btn-primary' : ''}`}>{c.actions[to]}</SubmitButton></form>
            ))}
          </div>
          {allowed.includes('completed') && (
            <form action={woTransition} className="space-y-2 border-t border-line pt-3">{hidden('completed')}
              <label className="label" htmlFor="wo-done">{c.completionHint}</label>
              <textarea id="wo-done" name="note" rows={3} minLength={20} required maxLength={4000} className="input" />
              <div className="flex justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{c.actions.completed}</SubmitButton></div>
            </form>
          )}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="card space-y-4 p-6">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div><dt className="flex items-center gap-1.5 text-xs text-ink-3"><MapPin className="size-3.5" aria-hidden />{c.fields.plant}</dt>
              <dd className="mt-0.5 font-medium"><Link href={`/app/${orgId}/plants/${wo.plant_id}`} className="text-brand">{wo.plants?.code}</Link>{wo.position_id ? <> · <Link href={`/app/${orgId}/positions/${wo.position_id}`} className="tabular text-brand">{wo.positions?.code}</Link></> : ` · ${c.plantWide}`}</dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-ink-3"><User className="size-3.5" aria-hidden />{c.fields.assignee}</dt><dd className="mt-0.5 font-medium">{wo.assignee_id ? people.get(wo.assignee_id) ?? '—' : c.unassigned}</dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-ink-3"><CalendarClock className="size-3.5" aria-hidden />{c.fields.due}</dt><dd className={`mt-0.5 font-medium ${overdue ? 'text-danger' : ''}`}>{wo.due_date ? d(wo.due_date) : '—'}</dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-ink-3"><Coins className="size-3.5" aria-hidden />{c.fields.loss}</dt>
              <dd className="tabular mt-0.5 text-sm">{wo.est_loss_kwh != null ? fill(lossMkd != null ? c.lossLine : c.lossLineKwh, { kwh: formatNumber(wo.est_loss_kwh, lang), mkd: formatNumber(lossMkd ?? 0, lang), kwp: formatNumber(Number(wo.est_kwp ?? 0), lang) }) : '—'}</dd></div>
            {wo.equipment && <div className="sm:col-span-2"><dt className="flex items-center gap-1.5 text-xs text-ink-3"><Wrench className="size-3.5" aria-hidden />{c.fields.position}</dt>
              <dd className="mt-0.5"><Link href={`/app/${orgId}/equipment/${wo.equipment.id}`} className="font-medium text-brand">{wo.equipment.equipment_models?.manufacturer} {wo.equipment.equipment_models?.model} · {wo.equipment.serial ?? '—'}</Link></dd></div>}
          </dl>
          {wo.description && <p className="whitespace-pre-line border-t border-line pt-4">{wo.description}</p>}
          {wo.completion_note && <p className="ok whitespace-pre-line">{wo.completion_note}</p>}
          {faults.length > 0 && (
            <div className="border-t border-line pt-4">
              <h2 className="text-sm font-semibold">{c.fields.faults}</h2>
              <ul className="mt-2 space-y-1.5">{faults.map((f) => <li key={f.id}><Link href={`/app/${orgId}/faults/${f.id}`} className="flex flex-wrap items-center gap-2 text-sm"><span className="tabular text-ink-3">{f.number}</span><span className={`badge ${SEVERITY_TONE[f.severity]}`}>{c.severities[f.severity]}</span><span className="text-brand">{f.title}</span><span className={`badge ${FAULT_TONE[f.status]}`}>{c.faultStatuses[f.status]}</span></Link></li>)}</ul>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-4">
          {owner && !['completed', 'closed', 'cancelled'].includes(wo.status) && (
            <section className="card p-5" aria-labelledby="as-h">
              <h2 id="as-h" className="font-semibold">{c.assignTitle}</h2>
              <form action={woAssign} className="mt-3 grid gap-3">
                <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="woId" value={wo.id} />
                <div><label className="label" htmlFor="as-who">{c.fields.assignee}</label><select id="as-who" name="assignee" defaultValue={wo.assignee_id ?? ''} className="input"><option value="">{c.unassigned}</option>{assignees.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label" htmlFor="as-due">{c.fields.due}</label><input id="as-due" name="due" type="date" defaultValue={wo.due_date ?? ''} className="input" /></div>
                  <div><label className="label" htmlFor="as-pri">{c.fields.priority}</label><select id="as-pri" name="priority" defaultValue={wo.priority} className="input">{Object.entries(c.priorities).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                </div>
                <SubmitButton pending={c.saving} className="btn btn-primary">{c.assign}</SubmitButton>
              </form>
              <form action={woTransition} className="mt-3 border-t border-line pt-3">{hidden('cancelled')}<SubmitButton pending={c.saving} className="btn btn-sm btn-danger">{c.actions.cancelled}</SubmitButton></form>
            </section>
          )}
          <section className="card p-5" aria-labelledby="tl-h">
            <h2 id="tl-h" className="flex items-center gap-2 font-semibold"><MessageSquare className="size-4 text-brand" aria-hidden />{c.timeline}</h2>
            <ol className="mt-3 space-y-3 border-l-2 border-line pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative text-sm">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-line-strong" aria-hidden />
                  <div className="font-medium">{e.kind === 'status' ? `${c.statuses[e.from_status ?? ''] ?? ''} → ${c.statuses[e.to_status ?? ''] ?? ''}` : e.kind === 'assigned' ? c.events.assigned : e.kind === 'created' ? c.events.created : c.events.comment}</div>
                  {e.note && <p className="mt-0.5 whitespace-pre-line text-ink-2">{e.note}</p>}
                  <div className="text-xs text-ink-3">{dt(e.at)} · {e.actor_id ? people.get(e.actor_id) ?? '—' : '—'}{e.client_at && Math.abs(Date.parse(e.at) - Date.parse(e.client_at)) > 120000 ? <> · <span title={c.offlineHint}>{c.offlineAt} {dt(e.client_at)}</span></> : null}</div>
                </li>
              ))}
            </ol>
            {(owner || mine) && (
              <form action={woComment} className="mt-4 space-y-2">
                <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="woId" value={wo.id} />
                <label className="sr-only" htmlFor="wo-c">{c.comment}</label>
                <textarea id="wo-c" name="note" rows={2} required maxLength={4000} className="input" placeholder={c.commentPh} />
                <div className="flex justify-end"><SubmitButton pending={c.saving} className="btn btn-sm">{c.send}</SubmitButton></div>
              </form>
            )}
          </section>
        </div>
      </div>
      <Attachments orgId={orgId} kind="work_order" ownerId={wo.id} lang={lang} canUpload={owner || mine} userId={user.id} isOwner={owner} back={self} />
    </div>
  );
}
