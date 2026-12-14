import { AlertTriangle } from 'lucide-react';
import { SiteHeader } from '@/components/landing/SiteHeader';
import { SiteFooter } from '@/components/landing/Sections';
import { landingCopy } from '@/lib/copy/landing';
import type { LegalDoc } from '@/lib/copy/legal';
import type { Lang } from '@/lib/i18n';

export function LegalPage({ doc, lang }: { doc: LegalDoc; lang: Lang }) {
  const c = landingCopy(lang);
  return (
    <>
      <SiteHeader c={c.nav} anchorsTo="/" />
      <main id="main" className="mx-auto max-w-3xl px-4 py-14 sm:py-20">
        <h1 className="text-4xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="mt-2 text-sm text-ink-3">{doc.updated}</p>
        {doc.draft && <p className="notice mt-6 flex items-start gap-2" role="note"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{doc.draft}</p>}
        <p className="mt-8 text-lg text-ink-2">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="mt-10">
            <h2 className="text-xl font-semibold">{s.h}</h2>
            {s.p.length > 1
              ? <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-2">{s.p.map((x) => <li key={x}>{x}</li>)}</ul>
              : <p className="mt-3 text-ink-2">{s.p[0]}</p>}
          </section>
        ))}
      </main>
      <SiteFooter c={c.footer} signIn={c.nav.signIn} />
    </>
  );
}
