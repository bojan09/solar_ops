import Link from 'next/link';
import { ArrowRight, Check, Clock, MapPin, Users, UserPlus } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { currentUser, createClient } from '@/lib/supabase/server';
import { membershipIn, plantsOf, teamOf } from '@/lib/data';

// Company overview. Phase 1: team numbers and a short getting-started list; plant data arrives in phase 2.
export default async function CompanyHome({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!; // the layout already returned 404 for non-members
  const { t } = await getDict();
  const supabase = await createClient();
  const { data: org } = await supabase.from('organizations').select('name').eq('id', orgId).single();
  const [team, plants] = await Promise.all([teamOf(orgId), plantsOf(orgId)]);
  const pending = team.filter((m) => m.status === 'pending').length;
  const members = team.filter((m) => m.status === 'active').length;
  const owner = me.role === 'owner';
  const d = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;
  const steps = [
    { done: true, title: t.stepCompany, lead: org?.name ?? '', href: '', cta: '' },
    { done: members > 1, title: t.stepInvite, lead: t.stepInviteLead, href: owner ? `/app/${orgId}/team` : '', cta: t.stepInvite },
    { done: plants.length > 0, title: t.stepPlants, lead: t.stepPlantsLead, href: `/app/${orgId}/plants/new`, cta: t.stepPlants },
  ];

  return (
    <div className="flex flex-col gap-8">
      {sp.joined && <p className="ok" role="status">{fill(t.joinActive, { org: org?.name ?? '' })}</p>}
      <header className="animate-rise">
        <p className="text-sm text-ink-3">{t.roles[me.role]}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{org?.name}</h1>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Link href={`/app/${orgId}/plants`} className="card card-hover animate-rise group flex items-center gap-4 p-6" style={d(30)}>
          <span className="grid size-12 place-items-center rounded-2xl bg-sun-soft text-sun-strong"><MapPin className="size-6" aria-hidden /></span>
          <div className="flex-1"><div className="tabular text-3xl font-semibold">{plants.length}</div><div className="text-sm text-ink-2">{t.navPlants}</div></div>
          <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
        <div className="card animate-rise flex items-center gap-4 p-6" style={d(60)}>
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Users className="size-6" aria-hidden /></span>
          <div><div className="tabular text-3xl font-semibold">{members}</div><div className="text-sm text-ink-2">{t.members} · {t.activeMembers}</div></div>
        </div>
        {owner && (
          <Link href={`/app/${orgId}/team`} className="card card-hover animate-rise group flex items-center gap-4 p-6" style={d(120)}>
            <span className={`grid size-12 place-items-center rounded-2xl ${pending ? 'bg-sun-soft text-sun-strong' : 'bg-surface-2 text-ink-3'}`}><Clock className="size-6" aria-hidden /></span>
            <div className="flex-1"><div className="tabular text-3xl font-semibold">{pending}</div><div className="text-sm text-ink-2">{t.waitingApproval}</div></div>
            <span className="flex items-center gap-1 text-sm font-semibold text-brand">{t.team}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        )}
      </div>

      {owner && (
        <section className="card animate-rise p-6" style={d(180)} aria-labelledby="start-h">
          <h2 id="start-h" className="text-lg font-semibold">{t.getStarted}</h2>
          <ol className="mt-4 space-y-3">
            {steps.map((s, i) => {
              const body = (
                <>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${s.done ? 'bg-ok-soft text-ok' : 'border border-line-strong text-ink-3'}`}>
                    {s.done ? <Check className="size-4" aria-label={t.done} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`flex items-center gap-2 font-medium ${s.done ? 'text-ink-2 line-through decoration-ink-3/40' : ''}`}>
                      {s.title}
                    </span>
                    <span className="mt-0.5 block text-sm text-ink-3">{s.lead}</span>
                  </span>
                  {s.href && !s.done && <span className="btn btn-sm btn-primary hidden sm:inline-flex">{i === 1 ? <UserPlus className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />}{s.cta}</span>}
                </>
              );
              return (
                <li key={s.title}>
                  {s.href && !s.done
                    ? <Link href={s.href} className="flex items-center gap-3 rounded-xl p-2 -m-2 hover:bg-surface-2">{body}</Link>
                    : <div className="flex items-center gap-3">{body}</div>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {!owner && <p className="notice">{t.phase2}</p>}
    </div>
  );
}
