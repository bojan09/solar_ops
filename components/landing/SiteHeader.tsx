import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { LangToggle } from '@/components/LangToggle';
import type { LandingCopy } from '@/lib/copy/landing';

// Sticky glass header over the dark hero. Mobile menu is a native <details> (works without JavaScript).
export function SiteHeader({ c, anchorsTo = '' }: { c: LandingCopy['nav']; anchorsTo?: string }) {
  // On other pages (legal) the section links point back to the landing page.
  const links = [
    { href: `${anchorsTo}#features`, label: c.features },
    { href: `${anchorsTo}#roles`, label: c.roles },
    { href: `${anchorsTo}#how`, label: c.how },
    { href: `${anchorsTo}#faq`, label: c.faq },
  ];
  return (
    <header className="nav-glass sticky top-0 z-40 border-b border-white/10">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4" aria-label="Main">
        <Brand tone="dark" />
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.href}><a href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/5 hover:text-white">{l.label}</a></li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block"><LangToggle tone="dark" /></div>
          <Link href="/sign-in" className="btn btn-sm btn-ghost-dark hidden sm:inline-flex">{c.signIn}</Link>
          <Link href="/sign-up" className="btn btn-sm btn-sun">{c.signUp}</Link>
          <details className="group relative lg:hidden">
            <summary className="btn btn-sm btn-ghost-dark list-none [&::-webkit-details-marker]:hidden" aria-label={c.menu}>
              <Menu className="size-4 group-open:hidden" aria-hidden /><X className="hidden size-4 group-open:block" aria-hidden />
            </summary>
            <div className="glass absolute right-0 mt-2 w-64 rounded-2xl bg-navy/95 p-2 shadow-lg">
              <ul className="flex flex-col">
                {links.map((l) => (
                  <li key={l.href}><a href={l.href} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-white/85 hover:bg-white/5">{l.label}</a></li>
                ))}
                <li className="sm:hidden"><Link href="/sign-in" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-white/85 hover:bg-white/5">{c.signIn}</Link></li>
              </ul>
              <div className="mt-1 border-t border-white/10 p-2 sm:hidden"><LangToggle tone="dark" /></div>
            </div>
          </details>
        </div>
      </nav>
    </header>
  );
}
