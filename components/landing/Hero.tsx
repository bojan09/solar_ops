import Link from 'next/link';
import { ArrowRight, Check, PlayCircle } from 'lucide-react';
import { DEMO_URL, type LandingCopy } from '@/lib/copy/landing';
import type { Lang } from '@/lib/i18n';
import { HeroPreview } from './HeroPreview';
import { PlantScene } from './PlantScene';

// Above the fold: CSS-only entrance (animate-rise), no reveal script, so it paints immediately (LCP = the H1).
export function Hero({ c, preview, lang }: { c: LandingCopy['hero']; preview: LandingCopy['preview']; lang: Lang }) {
  const d = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;
  return (
    <section className="hero-bg relative overflow-hidden text-white">
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0" />
      <PlantScene className="parallax pointer-events-none absolute right-[-12%] bottom-0 w-[110%] max-w-none opacity-35 sm:w-[80%] lg:right-[-6%] lg:w-[62%] lg:opacity-60" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-24 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-8 lg:pt-24 lg:pb-32">
        <div>
          <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80" style={d(0)}>
            <span className="animate-pulse-dot size-1.5 rounded-full bg-emerald-400" />{c.eyebrow}
          </p>
          <h1 className="mt-6 text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl lg:text-[4.2rem]">
            <span className="animate-rise block" style={d(60)}>{c.title1}</span>
            <span className="animate-rise block" style={d(140)}>{c.title2}</span>
            <span className="animate-rise text-gradient-sun block" style={d(220)}>{c.title3}</span>
          </h1>
          <p className="animate-rise mt-6 max-w-xl text-lg text-pretty text-white/70" style={d(300)}>{c.lead}</p>
          <div className="animate-rise mt-8 flex flex-wrap gap-3" style={d(380)}>
            <Link href="/sign-up" className="btn btn-lg btn-sun btn-shine">{c.primary}<ArrowRight className="size-4" aria-hidden /></Link>
            <a href={DEMO_URL} className="btn btn-lg btn-ghost-dark"><PlayCircle className="size-4" aria-hidden />{c.secondary}</a>
          </div>
          <ul className="animate-rise mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/65" style={d(460)}>
            {c.trust.map((x) => <li key={x} className="flex items-center gap-1.5"><Check className="size-4 text-emerald-400" aria-hidden />{x}</li>)}
          </ul>
        </div>
        <div className="animate-rise flex justify-center lg:justify-end" style={d(300)}>
          <HeroPreview c={preview} lang={lang} />
        </div>
      </div>
    </section>
  );
}
