import Link from 'next/link';
import { AlertTriangle, ArrowRight, Check, ClipboardList, Clock, MapPin, TriangleAlert, UserPlus, Users } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { opsCopy } from '@/lib/copy/ops';
import { currentUser, createClient } from '@/lib/supabase/server';
import { faultsOf, membershipIn, ordersOf, peopleOf, plantsOf, teamOf } from '@/lib/data';
import { fmtDate, todayIso } from '@/lib/dates';
import { OrderList } from '@/components/ops/OrderList';

// Company overview: today's operations at a glance; technicians see their own work first.
export default async function CompanyHome({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!; // the layout already returned 404 for non-members
  const { t, lang } = await getDict();
  const c = opsCopy(lang);
  const supabase = await createClient();
  const [{ data: org }, team, plants, active, faults, mine, people] = await Promise.all([
    supabase.from('organizations').select('name').eq('id', orgId).single(),
    teamOf(orgId), plantsOf(orgId), ordersOf(orgId, { filter: 'active' }), faultsOf(orgId, { status: 'open', limit: 500 }),
    me.role === 'viewer' ? Promise.resolve([]) : ordersOf(orgId, { filter: 'mine', userId: user.id }), peopleOf(orgId),
  ]);
  const pending = team.filter((m) => m.status === 'pending').length;
  const members = team.filter((m) => m.status === 'active').length;
  const owner = me.role === 'owner';
  const today = todayIso();
  const overdue = active.filter((w) => w.due_date && w.due_date < today && w.status !== 'completed').length;
  const toVerify = active.filter((w) => w.status === 'completed').length;
  const d = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;
  const base = `/app/${orgId}`;
  const steps = [
    { done: true, title: t.stepCompany, lead: org?.name ?? '', href: '', cta: '' },
    { done: plants.length > 0, title: t.stepPlants, lead: t.stepPlantsLead, href: `${base}/plants/new`, cta: t.stepPlants },
    { done: members > 1, title: t.stepInvite, lead: t.stepInviteLead, href: `${base}/team`, cta: t.stepInvite },
  ];
  const tile = (href: string, Icon: typeof Users, value: number, label: string, tone: string, i: number) => (
    <Link href={href} className="card card-hover animate-rise group flex items-center gap-3 p-4 sm:gap-4 sm:p-5" style={d(i * 50)}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl sm:size-11 sm:rounded-2xl ${tone}`}><Icon className="size-4 sm:size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1"><div className="tabular text-xl font-semibold sm:text-2xl">{value}</div><div className="text-xs leading-tight text-ink-2 sm:truncate sm:text-sm">{label}</div></div>
      <ArrowRight className="hidden size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 sm:block" aria-hidden />
    </Link>
  );

  return (
    <div className="flex flex-col gap-8">
      {sp.joined && <p className="ok" role="status">{fill(t.joinActive, { org: org?.name ?? '' })}</p>}
      <header className="animate-rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-3">{t.roles[me.role]}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{org?.name}</h1>
        </div>
        {me.role !== 'viewer' && plants.length > 0 && <Link href={`${base}/faults?report=1`} className="btn"><TriangleAlert className="size-4 text-danger" aria-hidden />{t.reportFault}</Link>}
      </header>

      {me.role === 'technician' && (
        <section aria-labelledby="mine-h" className="space-y-3">
          <h2 id="mine-h" className="text-xl font-semibold">{t.myWork}</h2>
          {mine.length ? <OrderList c={c} orgId={orgId} rows={mine} people={people} today={today} dateFmt={fmtDate(lang)} /> : <p className="card text-ink-2">{c.noMyWork}</p>}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tile(`${base}/work-orders`, ClipboardList, active.length, t.activeOrders, 'bg-brand-soft text-brand', 0)}
        {tile(`${base}/work-orders`, AlertTriangle, overdue, t.overdueOrders, overdue ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-ink-3', 1)}
        {tile(`${base}/faults`, TriangleAlert, faults.length, t.openFaults, faults.length ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-ink-3', 2)}
        {tile(`${base}/plants`, MapPin, plants.length, t.navPlants, 'bg-sun-soft text-sun-strong', 3)}
      </div>

      {owner && (toVerify > 0 || pending > 0) && (
        <div className="grid grid-cols-2 gap-3">
          {toVerify > 0 && tile(`${base}/work-orders`, Check, toVerify, c.statuses.completed, 'bg-ok-soft text-ok', 4)}
          {pending > 0 && tile(`${base}/team`, Clock, pending, t.waitingApproval, 'bg-sun-soft text-sun-strong', 5)}
        </div>
      )}

      {owner && active.length > 0 && (
        <section aria-labelledby="act-h" className="space-y-3">
          <div className="flex items-end justify-between"><h2 id="act-h" className="text-xl font-semibold">{t.activeOrders}</h2><Link href={`${base}/work-orders`} className="text-sm font-medium text-brand">{c.filters.all} →</Link></div>
          <OrderList c={c} orgId={orgId} rows={active.slice(0, 5)} people={people} today={today} dateFmt={fmtDate(lang)} />
        </section>
      )}

      {owner && steps.some((s) => !s.done) && (
        <section className="card animate-rise p-6" aria-labelledby="start-h">
          <h2 id="start-h" className="text-lg font-semibold">{t.getStarted}</h2>
          <ol className="mt-4 space-y-3">
            {steps.map((s, i) => {
              const body = (
                <>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${s.done ? 'bg-ok-soft text-ok' : 'border border-line-strong text-ink-3'}`}>{s.done ? <Check className="size-4" aria-label={t.done} /> : i + 1}</span>
                  <span className="min-w-0 flex-1"><span className={`block font-medium ${s.done ? 'text-ink-2 line-through decoration-ink-3/40' : ''}`}>{s.title}</span><span className="mt-0.5 block text-sm text-ink-3">{s.lead}</span></span>
                  {s.href && !s.done && <span className="btn btn-sm btn-primary hidden sm:inline-flex">{i === 2 ? <UserPlus className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />}{s.cta}</span>}
                </>
              );
              return <li key={s.title}>{s.href && !s.done ? <Link href={s.href} className="-m-2 flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">{body}</Link> : <div className="flex items-center gap-3">{body}</div>}</li>;
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
