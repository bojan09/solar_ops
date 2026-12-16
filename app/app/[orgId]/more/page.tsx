import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { opsCopy } from '@/lib/copy/ops';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { LangToggle } from '@/components/LangToggle';
import { SignOutButton } from '@/components/shell/SignOutButton';
import { fieldCopy } from '@/lib/copy/field';
import { accountCopy } from '@/lib/copy/account';

// Phone: everything that does not fit in the bottom bar.
export default async function More({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { t, lang } = await getDict();
  const c = opsCopy(lang);
  const base = `/app/${orgId}`;
  const items: [string, string][] = [...(me.role !== 'viewer' ? [[`${base}/field`, t.navField]] as [string, string][] : []), [`${base}/alarms`, t.navAlarms], [`${base}/production`, t.navProduction], [`${base}/deadlines`, t.navDeadlines], [`${base}/plants`, t.navPlants], [`${base}/equipment`, t.navEquipment], [`${base}/contacts`, t.navContacts], [`${base}/help`, t.navHelp], [`${base}/academy`, t.navAcademy],
    ...(me.role === 'owner' ? [[`${base}/team`, t.navTeam], [`${base}/settings`, c.settings]] as [string, string][] : []), ['/app/account', accountCopy(lang).account], ['/app?new=1', t.switchCompany]];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">{c.more}</h1>
      <ul className="card divide-y divide-line overflow-hidden p-0">
        {items.map(([href, label]) => <li key={href}><Link href={href} className="flex min-h-14 items-center justify-between px-5 font-medium hover:bg-surface-2">{label}<ChevronRight className="size-4 text-ink-3" aria-hidden /></Link></li>)}
      </ul>
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-ink-3">{user.email}</span><LangToggle /><SignOutButton label={t.signOut} pendingWarning={fieldCopy(lang).signOutPending} /></div>
    </div>
  );
}
