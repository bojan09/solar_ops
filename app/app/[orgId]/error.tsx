'use client';
// Error screen for the company pages: reported to the error log, with retry and a way back.
import { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { reportError } from '@/lib/report';

export default function OrgError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError('boundary', error); }, [error]);
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en';
  return (
    <div className="card mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center" role="alert">
      <span className="grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger"><TriangleAlert className="size-6" aria-hidden /></span>
      <h1 className="text-xl font-semibold">{en ? 'Something went wrong' : 'Нешто не тргна како што треба'}</h1>
      <p className="text-sm text-ink-2">{en ? 'The error has been recorded. Try again; if it keeps happening, go back to the overview.' : 'Грешката е забележана. Обидете се повторно; ако се повторува, вратете се на прегледот.'}</p>
      {error.digest && <p className="tabular text-xs text-ink-3">#{error.digest}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => reset()}><RefreshCw className="size-4" aria-hidden />{en ? 'Try again' : 'Обиди се повторно'}</button>
        <Link href="/app" className="btn">{en ? 'Overview' : 'Преглед'}</Link>
      </div>
    </div>
  );
}
