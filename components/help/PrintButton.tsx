'use client';
// Print or save the article as PDF with the browser's own dialog (navigation is hidden by the print stylesheet).
import { Printer } from 'lucide-react';

export function PrintButton({ label }: { label: string }) {
  return <button type="button" className="btn btn-sm print:hidden" onClick={() => window.print()}><Printer className="size-3.5" aria-hidden />{label}</button>;
}
