'use client';
// Two quiet prompts at the bottom of the app:
//  · "New changes": someone changed this company's data since the page was rendered (org_settings.activity_at,
//    a single-row read every 30 s while the tab is visible, and on focus) → Refresh re-renders in place.
//  · "New version": a newer deploy is live (/version differs from the build this page runs) → Update reloads.
// The page's own server actions re-render the layout with the new activity time, so your own edits never prompt.
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, Sparkles } from 'lucide-react';

const DATA_MS = 30_000;
const VERSION_MS = 5 * 60_000;
const BUILD = process.env.NEXT_PUBLIC_APP_VERSION ?? 'dev';

type L = { changes: string; refresh: string; version: string; update: string };

export function UpdateBar({ orgId, activityAt, l }: { orgId: string; activityAt: string | null; l: L }) {
  const router = useRouter();
  const [latest, setLatest] = useState<string | null>(null);
  const [newVersion, setNewVersion] = useState(false);
  const [pending, start] = useTransition();
  const base = useRef(activityAt);
  // A fresh render (navigation, refresh, own server action) brings a new baseline; "changed" is derived from it.
  useEffect(() => { base.current = activityAt; }, [activityAt]);
  const changed = !!latest && !!activityAt && Date.parse(latest) > Date.parse(activityAt);

  const checkData = useCallback(async () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine || !base.current) return;
    // Loaded lazily: the first check runs 30 s after the page, well after it is interactive.
    const { createClient } = await import('@/lib/supabase/client');
    const { data } = await createClient().from('org_settings').select('activity_at').eq('org_id', orgId).maybeSingle();
    if (data?.activity_at && Date.parse(data.activity_at) > Date.parse(base.current)) setLatest(data.activity_at);
  }, [orgId]);
  const checkVersion = useCallback(async () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine || BUILD.startsWith('local-')) return;
    try {
      const r = await fetch('/version', { cache: 'no-store' });
      const { v } = (await r.json()) as { v: string };
      if (v && v !== BUILD) setNewVersion(true);
    } catch { /* offline or deploying: try again later */ }
  }, []);

  useEffect(() => {
    const d = setInterval(checkData, DATA_MS); const v = setInterval(checkVersion, VERSION_MS);
    const onFocus = () => { void checkData(); void checkVersion(); };
    document.addEventListener('visibilitychange', onFocus); window.addEventListener('focus', onFocus);
    const first = setTimeout(checkVersion, 10_000);
    return () => { clearInterval(d); clearInterval(v); clearTimeout(first); document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('focus', onFocus); };
  }, [checkData, checkVersion]);

  const update = async () => {
    try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* no service worker */ }
    window.location.reload();
  };

  if (!changed && !newVersion) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 lg:bottom-6" role="status" aria-live="polite">
      <div className="animate-rise pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4 text-sm shadow-md">
        {newVersion ? <Sparkles className="size-4 shrink-0 text-sun-strong" aria-hidden /> : <RefreshCw className={`size-4 shrink-0 text-brand ${pending ? 'animate-spin' : ''}`} aria-hidden />}
        <span>{newVersion ? l.version : l.changes}</span>
        {newVersion
          ? <button type="button" className="btn btn-sm btn-primary" onClick={update}>{l.update}</button>
          : <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => start(() => { router.refresh(); })}>{l.refresh}</button>}
      </div>
    </div>
  );
}
