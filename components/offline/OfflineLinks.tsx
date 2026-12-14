'use client';
// Offline page actions: retry, and open the last field page used on this phone (it works without internet).
import { useSyncExternalStore } from 'react';
import { RefreshCw, Smartphone } from 'lucide-react';

export function OfflineLinks({ openField, retry }: { openField: string; retry: string }) {
  const field = useSyncExternalStore(() => () => {}, () => { try { return localStorage.getItem('solarops.lastField'); } catch { return null; } }, () => null);
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {field && <a href={field} className="btn btn-primary"><Smartphone className="size-4" aria-hidden />{openField}</a>}
      <button type="button" className="btn" onClick={() => window.location.reload()}><RefreshCw className="size-4" aria-hidden />{retry}</button>
    </div>
  );
}
