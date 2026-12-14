'use client';
// Per-device switch for Web Push (Notifications page). State comes from the browser: permission + subscription.
import { useEffect, useState } from 'react';
import { BellOff, BellRing, Loader2 } from 'lucide-react';
import type { NotifyCopy } from '@/lib/copy/notify';
import { disablePush, enablePush, pushState, type PushState } from '@/lib/push';

export function PushToggle({ c }: { c: NotifyCopy }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => { let alive = true; void pushState().then((s) => { if (alive) setState(s); }); return () => { alive = false; }; }, []);
  async function toggle() {
    setBusy(true); setErr(false);
    try { setState(state === 'on' ? await disablePush() : await enablePush()); } catch { setErr(true); } finally { setBusy(false); }
  }
  return (
    <section className="card flex flex-col gap-3 p-5" aria-labelledby="push-h">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`grid size-10 place-items-center rounded-xl ${state === 'on' ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-ink-3'}`}>{state === 'on' ? <BellRing className="size-5" aria-hidden /> : <BellOff className="size-5" aria-hidden />}</span>
        <div className="min-w-0 flex-1"><h2 id="push-h" className="font-semibold">{c.pushTitle}</h2><p className="text-sm text-ink-2">{c.pushLead}</p></div>
        {(state === 'on' || state === 'off') && (
          <button type="button" className={`btn btn-sm ${state === 'on' ? '' : 'btn-primary'}`} onClick={() => void toggle()} disabled={busy} aria-pressed={state === 'on'} data-testid="push-toggle">
            {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}{busy ? c.working : state === 'on' ? c.disable : c.enable}
          </button>
        )}
      </div>
      {state === 'on' && <p className="text-sm text-ok" data-testid="push-state">{c.pushOn}</p>}
      {state === 'off' && <p className="text-sm text-ink-3" data-testid="push-state">{c.pushOff}</p>}
      {state === 'denied' && <p className="text-sm text-warn">{c.pushDenied}</p>}
      {state === 'unsupported' && <p className="text-sm text-ink-3">{c.pushUnsupported}</p>}
      {err && <p className="error" role="alert">{c.pushError}</p>}
    </section>
  );
}
