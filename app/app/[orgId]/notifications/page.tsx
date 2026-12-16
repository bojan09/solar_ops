import type { Metadata } from 'next';
import { Bell, CalendarClock, CheckCheck, ClipboardCheck, ClipboardList, GraduationCap, TriangleAlert } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { notifyCopy } from '@/lib/copy/notify';
import { currentUser } from '@/lib/supabase/server';
import { notificationsOf } from '@/lib/data';
import { fmtDateTime } from '@/lib/dates';
import { PushToggle } from '@/components/notify/PushToggle';
import { SubmitButton } from '@/components/SubmitButton';
import { markAllRead } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: notifyCopy(lang).title };
}

const ICON = { wo_assigned: ClipboardList, wo_completed: ClipboardCheck, fault_critical: TriangleAlert, daily_digest: CalendarClock, academy_assigned: GraduationCap } as const;
const TONE: Record<string, string> = { wo_assigned: 'bg-brand-soft text-brand', wo_completed: 'bg-ok-soft text-ok', fault_critical: 'bg-danger-soft text-danger', daily_digest: 'bg-warn-soft text-warn', academy_assigned: 'bg-sun-soft text-sun-strong' };

export default async function Notifications({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const user = (await currentUser())!;
  const { lang } = await getDict();
  const c = notifyCopy(lang);
  const rows = await notificationsOf(orgId, user.id);
  const unread = rows.filter((r) => !r.read_at).length;
  const dt = fmtDateTime(lang);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl"><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></div>
        {unread > 0 && (
          <form action={markAllRead}><input type="hidden" name="orgId" value={orgId} /><SubmitButton pending={c.working} className="btn btn-sm"><CheckCheck className="size-4" aria-hidden />{c.markAll}</SubmitButton></form>
        )}
      </header>
      <PushToggle c={c} />
      {rows.length ? (
        <ul className="card divide-y divide-line overflow-hidden p-0" id="notifications">
          {rows.map((n) => {
            const Icon = ICON[n.kind as keyof typeof ICON] ?? Bell;
            return (
              <li key={n.id}>
                <a href={`/app/${orgId}/notifications/open/${n.id}`} className={`flex items-start gap-3 px-5 py-3 hover:bg-surface-2 ${n.read_at ? '' : 'bg-brand-soft/25'}`} data-unread={n.read_at ? undefined : '1'}>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${TONE[n.kind] ?? 'bg-surface-2 text-ink-2'}`}><Icon className="size-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${n.read_at ? 'font-medium' : 'font-semibold'}`}>{n.title}</span>
                    {n.body && <span className="block text-sm text-ink-2">{n.body}</span>}
                    <span className="mt-0.5 block text-xs text-ink-3">{c.kinds[n.kind] ?? ''} · {dt(n.created_at)}</span>
                  </span>
                  {!n.read_at && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-hidden />}
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-ink-3"><Bell className="size-6" aria-hidden /></span>
          <p className="font-semibold">{c.none}</p><p className="max-w-md text-sm text-ink-2">{c.noneLead}</p>
        </div>
      )}
    </div>
  );
}
