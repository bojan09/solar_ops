import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftRight, ChevronDown, CircleHelp, GraduationCap } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { LangToggle } from '@/components/LangToggle';
import { RoleBadge } from '@/components/RoleBadge';
import { SideNav, BottomNav, type NavItem } from '@/components/shell/NavLinks';
import { SignOutButton } from '@/components/shell/SignOutButton';
import { fieldCopy } from '@/lib/copy/field';
import { notifyCopy } from '@/lib/copy/notify';
import { Bell } from '@/components/notify/Bell';
import { ErrorReporter } from '@/components/ErrorReporter';
import { UpdateBar } from '@/components/UpdateBar';
import { HelpButton } from '@/components/help/HelpButton';
import { TourHost } from '@/components/tour/TourHost';
import { tourCopy } from '@/lib/copy/tour';
import { getDict } from '@/lib/i18n';
import { currentUser, createClient } from '@/lib/supabase/server';
import { membershipIn, unreadCount } from '@/lib/data';

// Company shell: sidebar on desktop (≥1024px), top bar + bottom navigation on phones.
// Modules that arrive in later phases are listed as "Soon" (visible, not clickable) so the roadmap is clear.
export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const user = (await currentUser())!;
  const me = await membershipIn(orgId, user.id);
  if (!me || me.status !== 'active') notFound();
  const { t, lang } = await getDict();
  const supabase = await createClient();
  const [{ data: org }, unread, { data: act }] = await Promise.all([
    supabase.from('organizations').select('name, practice').eq('id', orgId).single(), unreadCount(orgId, user.id),
    supabase.from('org_settings').select('activity_at').eq('org_id', orgId).maybeSingle(),
  ]);
  const upd = lang === 'en'
    ? { changes: 'There are new changes.', refresh: 'Refresh', version: 'A new version of SolarOps is available.', update: 'Update' }
    : { changes: 'Има нови промени.', refresh: 'Освежи', version: 'Достапна е нова верзија на SolarOps.', update: 'Ажурирај' };
  const nc = notifyCopy(lang);
  const tc = tourCopy(lang);
  const bellLabel = unread ? nc.bell.replace('{n}', String(unread)) : nc.bellNone;
  const base = `/app/${orgId}`;
  const items: NavItem[] = [
    { href: base, label: t.navHome, icon: 'home', exact: true },
    { href: `${base}/work-orders`, label: t.navOrders, icon: 'orders' },
    ...(me.role !== 'viewer' ? [{ href: `${base}/field`, label: t.navField, icon: 'field' } as NavItem] : []),
    { href: `${base}/faults`, label: t.navFaults, icon: 'faults' },
    { href: `${base}/alarms`, label: t.navAlarms, icon: 'alarms' },
    { href: `${base}/production`, label: t.navProduction, icon: 'production' },
    { href: `${base}/plants`, label: t.navPlants, icon: 'plants' },
    { href: `${base}/equipment`, label: t.navEquipment, icon: 'equipment' },
    { href: `${base}/contacts`, label: t.navContacts, icon: 'contacts' },
    { href: `${base}/deadlines`, label: t.navDeadlines, icon: 'deadlines' },
    { href: `${base}/scan`, label: t.navScan, icon: 'scan' },
    ...(me.role === 'owner' ? [{ href: `${base}/team`, label: t.navTeam, icon: 'team' } as NavItem, { href: `${base}/settings`, label: t.navSettings, icon: 'settings' } as NavItem] : []),
  ];
  // Phone bottom bar: four main destinations + More (everything else).
  // Technicians get field mode (works offline) in the bar instead of the work-order list.
  const pick = (href: string) => items.find((i) => i.href === href)!;
  const bottom: NavItem[] = me.role === 'technician'
    ? [pick(base), pick(`${base}/field`), pick(`${base}/faults`), { href: `${base}/scan`, label: t.navScan, icon: 'scan' }, { href: `${base}/more`, label: t.navMore, icon: 'more' }]
    : [pick(base), pick(`${base}/work-orders`), pick(`${base}/faults`), { href: `${base}/scan`, label: t.navScan, icon: 'scan' }, { href: `${base}/more`, label: t.navMore, icon: 'more' }];
  const soon: string[] = [];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">{t.skip}</a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-3"><Brand href="/app" /><div className="flex items-center gap-1"><HelpButton orgId={orgId} role={me.role} label={t.helpHere} /><Bell href={`${base}/notifications`} count={unread} label={bellLabel} /></div></div>
        <div className="mx-3 rounded-2xl border border-line bg-surface-2 p-3">
          <div className="truncate font-semibold" title={org?.name ?? ''}>{org?.name}</div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <RoleBadge role={me.role} label={t.roles[me.role]} />
            <Link href="/app?new=1" className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-brand hover:bg-brand-soft"><ArrowLeftRight className="size-3.5" aria-hidden />{t.switchCompany}</Link>
          </div>
        </div>
        <nav aria-label={t.navMenu} data-tour="nav" className="mt-4 flex-1 overflow-y-auto px-3">
          <SideNav items={items} />
          {soon.length > 0 && <p className="mt-6 px-3 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">{t.navSoon}</p>}
          <ul className="mt-1 space-y-1" aria-label={t.navSoon}>
            {soon.map((s) => (
              <li key={s} className="flex min-h-10 items-center justify-between rounded-xl px-3 text-sm text-ink-3">
                {s}<span className="badge bg-surface-2 text-[10px] text-ink-3">{t.navSoon}</span>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line p-3">
          {/* Help and Academy sit outside the scrolling menu so it is always in sight. */}
          <div className="mb-2 grid grid-cols-2 gap-1">
            <Link href={`${base}/help`} className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"><CircleHelp className="size-[18px] shrink-0" aria-hidden />{t.navHelp}</Link>
            <Link href={`${base}/academy`} data-tour="academy" className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"><GraduationCap className="size-[18px] shrink-0" aria-hidden />{t.navAcademy}</Link>
          </div>
          <Link href="/app/account" className="block truncate px-1 text-xs text-ink-3 hover:text-brand" title={user.email}>{user.email}</Link>
          <div className="mt-2 flex gap-2"><LangToggle /><SignOutButton label={t.signOut} pendingWarning={fieldCopy(lang).signOutPending} /></div>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Brand href="/app" />
          <div className="flex items-center gap-1">
          <HelpButton orgId={orgId} role={me.role} label={t.helpHere} />
          <Bell href={`${base}/notifications`} count={unread} label={bellLabel} />
          <details className="group relative">
            <summary className="btn btn-sm max-w-[55vw] list-none [&::-webkit-details-marker]:hidden">
              <span className="truncate">{org?.name}</span><ChevronDown className="size-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="card absolute right-0 z-40 mt-2 w-72 p-3 shadow-lg">
              <div className="font-semibold">{org?.name}</div>
              <div className="mt-1"><RoleBadge role={me.role} label={t.roles[me.role]} /></div>
              <Link href="/app/account" className="mt-2 block truncate text-xs text-ink-3 hover:text-brand">{user.email}</Link>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <Link href="/app?new=1" className="btn btn-sm"><ArrowLeftRight className="size-3.5" aria-hidden />{t.switchCompany}</Link>
                <LangToggle />
                <SignOutButton label={t.signOut} pendingWarning={fieldCopy(lang).signOutPending} />
              </div>
            </div>
          </details>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 lg:px-8 lg:pt-10 lg:pb-12">
        {org?.practice && (
          <p className="notice mb-6 flex flex-wrap items-center justify-between gap-2" role="note" data-testid="practice-banner">
            <span><b>{t.practice}</b> · {t.practiceBanner}</span>
            <Link href="/app?academy=1" className="text-sm font-semibold text-brand">{t.practiceBack}</Link>
          </p>
        )}
        {children}
      </main>
      <BottomNav items={bottom} label={t.navMenu} />
      <ErrorReporter />
      <Suspense fallback={null}><TourHost orgId={orgId} role={me.role} lang={lang} labels={{ next: tc.next, back: tc.back, done: tc.done, close: tc.close, step: tc.step }} /></Suspense>
      <UpdateBar orgId={orgId} activityAt={act?.activity_at ?? null} l={upd} />
    </div>
  );
}
