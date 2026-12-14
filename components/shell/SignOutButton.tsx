'use client';
// Sign out. If field mode still holds unsent changes on this phone, ask first: signing out clears the offline store.
import { LogOut } from 'lucide-react';
import { listOps } from '@/lib/offline/outbox';

export function SignOutButton({ label, className = 'btn btn-sm', pendingWarning }: { label: string; className?: string; pendingWarning?: string }) {
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (!pendingWarning || e.currentTarget.dataset.confirmed) return;
    e.preventDefault();
    const form = e.currentTarget;
    let n = 0;
    try { n = (await listOps()).length; } catch { /* no offline store */ }
    if (n > 0 && !window.confirm(pendingWarning.replace('{n}', String(n)))) return;
    form.dataset.confirmed = '1';
    form.requestSubmit();
  }
  return (
    <form action="/auth/sign-out" method="post" onSubmit={(e) => void onSubmit(e)}>
      <button className={className} type="submit"><LogOut className="size-3.5" aria-hidden />{label}</button>
    </form>
  );
}
