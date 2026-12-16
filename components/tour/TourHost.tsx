'use client';
// Runs a guided tour when the URL has ?tour=<id> on that tour's screen. The overlay code loads only then.
// Closing removes the parameter without reloading the page.
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import type { Role } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import { TOURS, isTour, tourSteps } from '@/lib/tours';
import type { TourLabels } from './TourOverlay';

const TourOverlay = dynamic(() => import('./TourOverlay'), { ssr: false });

export function TourHost({ orgId, role, lang, labels }: { orgId: string; role: Role; lang: Lang; labels: TourLabels }) {
  const path = usePathname() ?? '';
  const want = useSearchParams().get('tour');
  const base = `/app/${orgId}`;
  const rest = path === base || path.startsWith(`${base}/`) ? path.slice(base.length) : null;
  const id = isTour(want) && TOURS[want].screen === rest && (TOURS[want].roles as Role[]).includes(role) ? want : null;
  const steps = useMemo(() => (id ? tourSteps(id, lang) : []), [id, lang]);
  const close = useCallback(() => {
    const u = new URL(window.location.href);
    u.searchParams.delete('tour');
    window.history.replaceState(null, '', `${u.pathname}${u.search}${u.hash}`);
  }, []);
  return id ? <TourOverlay key={id} steps={steps} labels={labels} onClose={close} /> : null;
}
