'use client';
import { Printer } from 'lucide-react';

export function PrintButton({ label }: { label: string }) {
  return <button type="button" className="btn btn-sm" onClick={() => window.print()}><Printer className="size-3.5" aria-hidden />{label}</button>;
}
