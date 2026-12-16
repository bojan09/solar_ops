import Link from 'next/link';
import { Bell as BellIcon } from 'lucide-react';

// Bell with the unread count (server-rendered; refreshes with every navigation).
export function Bell({ href, count, label }: { href: string; count: number; label: string }) {
  return (
    <Link href={href} className="relative grid size-10 shrink-0 place-items-center rounded-xl text-ink-2 hover:bg-surface-2" aria-label={label} data-testid="bell" data-tour="bell">
      <BellIcon className="size-5" aria-hidden />
      {count > 0 && <span className="tabular absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-semibold text-white" data-testid="bell-count">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
