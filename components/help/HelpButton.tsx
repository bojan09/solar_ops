'use client';
// The "?" in the app header: opens the help article for the screen you are on (metadata only, no article text).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CircleHelp } from 'lucide-react';
import type { Role } from '@/lib/database.types';
import { slugForScreen } from '@/lib/help/meta';

export function HelpButton({ orgId, role, label }: { orgId: string; role: Role; label: string }) {
  const path = usePathname() ?? '';
  const base = `/app/${orgId}`;
  const rest = path.startsWith(base) ? path.slice(base.length) : '';
  const href = rest.startsWith('/help') ? `${base}/help` : `${base}/help/${slugForScreen(rest, role)}`;
  return (
    <Link href={href} data-tour="help" className="grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-surface-2 hover:text-ink" aria-label={label} title={label}>
      <CircleHelp className="size-5" aria-hidden />
    </Link>
  );
}
