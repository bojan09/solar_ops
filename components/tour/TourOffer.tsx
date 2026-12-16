'use client';
// One-time offer of the overview tour, shown in the page (not floating, so it never covers anything).
// Remembered per browser; nothing is stored on the server.
import { useState, useSyncExternalStore } from 'react';
import { Compass } from 'lucide-react';

const KEY = 'solarops:tour-offer';
const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private mode: offer again next time */ } };
const noop = () => () => {};

export function TourOffer({ l }: { l: { offerTitle: string; offerBody: string; offerStart: string; offerLater: string } }) {
  const wasSeen = useSyncExternalStore(noop, seen, () => true);
  const [hidden, setHidden] = useState(false);
  if (wasSeen || hidden) return null;
  const start = () => {
    remember(); setHidden(true);
    const u = new URL(window.location.href); u.searchParams.set('tour', 'start');
    window.history.replaceState(null, '', `${u.pathname}${u.search}`);
  };
  return (
    <section aria-labelledby="tour-offer-h" className="card animate-rise flex flex-col gap-3 p-4 sm:flex-row sm:items-center" data-testid="tour-offer">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Compass className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1"><h2 id="tour-offer-h" className="font-semibold">{l.offerTitle}</h2><p className="text-sm text-ink-2">{l.offerBody}</p></div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm" onClick={() => { remember(); setHidden(true); }}>{l.offerLater}</button>
        <button type="button" className="btn btn-sm btn-primary" onClick={start}>{l.offerStart}</button>
      </div>
    </section>
  );
}
