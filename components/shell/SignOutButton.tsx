'use client';
// Sign out. If field mode still holds unsent changes on this phone, ask first: signing out clears the offline store.
// Push notifications on this device are switched off first (they belong to the person, not the device).
// Both helpers are loaded on click, so this button (on every page) adds nothing to the first load.
import { LogOut } from 'lucide-react';

export function SignOutButton({ label, className = 'btn btn-sm', pendingWarning }: { label: string; className?: string; pendingWarning?: string }) {
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (e.currentTarget.dataset.confirmed) return;
    e.preventDefault();
    const form = e.currentTarget;
    if (pendingWarning) {
      let n = 0;
      try { const { listOps } = await import('@/lib/offline/outbox'); n = (await listOps()).length; } catch { /* no offline store */ }
      if (n > 0 && !window.confirm(pendingWarning.replace('{n}', String(n)))) return;
    }
    // This device stops receiving the person's notifications.
    try { const { disablePush } = await import('@/lib/push'); await disablePush(); } catch { /* push not set up */ }
    form.dataset.confirmed = '1';
    form.requestSubmit();
  }
  return (
    <form action="/auth/sign-out" method="post" onSubmit={(e) => void onSubmit(e)}>
      <button className={className} type="submit"><LogOut className="size-3.5" aria-hidden />{label}</button>
    </form>
  );
}
