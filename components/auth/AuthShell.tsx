import Link from 'next/link';
import { Check, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { LangToggle } from '@/components/LangToggle';
import { PlantScene } from '@/components/landing/PlantScene';
import type { Dict } from '@/lib/i18n';

// Split auth layout: brand panel (desktop) + form column. On phones only the form column shows, with a compact header.
export function AuthShell({ t, children }: { t: Dict; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="hero-bg relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div className="relative"><Brand tone="dark" /></div>
        <div className="relative mt-16 max-w-md">
          <h2 className="animate-rise text-4xl leading-tight font-semibold tracking-tight text-balance">{t.panelTitle}</h2>
          <ul className="mt-8 space-y-3">
            {t.panelPoints.map((p, i) => (
              <li key={p} className="animate-rise flex items-start gap-3 text-white/80" style={{ '--d': `${120 + i * 80}ms` } as React.CSSProperties}>
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300"><Check className="size-3.5" aria-hidden /></span>{p}
              </li>
            ))}
          </ul>
        </div>
        <PlantScene className="pointer-events-none absolute -right-16 bottom-0 w-[115%] opacity-60" />
        <p className="relative mt-auto flex items-center gap-2 text-sm text-white/60"><ShieldCheck className="size-4" aria-hidden />{t.panelNote}</p>
      </aside>
      <div className="flex flex-col">
        <header className="flex items-center justify-between px-4 py-4 sm:px-8">
          <div className="lg:invisible"><Brand /></div>
          <LangToggle />
        </header>
        <main id="main" className="flex flex-1 items-start justify-center px-4 pt-4 pb-12 sm:items-center sm:px-8">
          <div className="animate-rise w-full max-w-[420px]">{children}</div>
        </main>
        <footer className="flex justify-center gap-4 px-4 pb-6 text-xs text-ink-3">
          <Link href="/privacy" className="inline-flex min-h-9 items-center hover:text-ink">{t.privacyShort}</Link>
          <Link href="/terms" className="inline-flex min-h-9 items-center hover:text-ink">{t.termsShort}</Link>
        </footer>
      </div>
    </div>
  );
}
