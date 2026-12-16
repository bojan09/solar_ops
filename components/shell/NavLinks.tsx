'use client';
// Company navigation with active state. Used in the desktop sidebar and the phone bottom bar.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CircleHelp, ClipboardList, Cpu, LayoutDashboard, MapPin, Menu, Phone, ScanLine, Settings, TriangleAlert, Users, BellRing, Factory, CalendarClock, Smartphone } from 'lucide-react';

const ICONS = { home: LayoutDashboard, team: Users, plants: MapPin, equipment: Cpu, contacts: Phone, faults: TriangleAlert, alarms: BellRing, production: Factory, field: Smartphone, deadlines: CalendarClock, orders: ClipboardList, settings: Settings, more: Menu, scan: ScanLine, help: CircleHelp } as const;
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

function useActive() {
  const path = usePathname();
  // Catalogue and positions belong to the equipment / plants sections.
  const p = path.replace(/\/catalog(\/|$)/, '/equipment$1').replace(/\/positions\//, '/plants/');
  return (i: NavItem) => (i.exact ? p === i.href : p === i.href || p.startsWith(i.href + '/'));
}

export function SideNav({ items }: { items: NavItem[] }) {
  const isActive = useActive();
  return (
    <ul className="space-y-1">
      {items.map((i) => {
        const Icon = ICONS[i.icon];
        const on = isActive(i);
        return (
          <li key={i.href}>
            <Link href={i.href} aria-current={on ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${on ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'}`}>
              <Icon className="size-[18px]" aria-hidden />{i.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function BottomNav({ items, label }: { items: NavItem[]; label: string }) {
  const isActive = useActive();
  return (
    <nav aria-label={label} data-tour="nav" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto flex max-w-md">
        {items.map((i) => {
          const Icon = ICONS[i.icon];
          const on = isActive(i);
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} aria-current={on ? 'page' : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${on ? 'text-brand' : 'text-ink-3'}`}>
                <Icon className="size-5" aria-hidden />{i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
