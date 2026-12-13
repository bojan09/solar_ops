'use client';
// Submit button that shows progress while its form's server action runs (prevents double submits).
import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';

export function SubmitButton({ children, pending, className = 'btn btn-primary w-full' }: { children: React.ReactNode; pending: string; className?: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={busy} aria-busy={busy}>
      {busy ? <><Loader2 className="size-4 animate-spin" aria-hidden />{pending}</> : children}
    </button>
  );
}
