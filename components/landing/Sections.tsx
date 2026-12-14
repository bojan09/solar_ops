import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight, BellRing, Briefcase, CalendarClock, Check, Coins, Eye, FileSpreadsheet, HardHat, Network, Plus, QrCode,
} from 'lucide-react';
import { Brand } from '@/components/Brand';
import { DEMO_URL, type LandingCopy } from '@/lib/copy/landing';

const d = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;

function SectionHead({ eyebrow, title, lead, center = true }: { eyebrow: string; title: string; lead?: string; center?: boolean }) {
  return (
    <div className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`} data-reveal>
      <p className="eyebrow text-brand">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {lead && <p className="mt-4 text-lg text-pretty text-ink-2">{lead}</p>}
    </div>
  );
}

/* ── Facts strip ─────────────────────────────────────────────────────────── */
export function Facts({ c }: { c: LandingCopy['facts'] }) {
  return (
    <section aria-label="SolarOps" className="relative z-10 mx-auto -mt-10 max-w-6xl px-4">
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-md lg:grid-cols-4">
        {c.map((f, i) => (
          <li key={f.label} className="bg-surface p-5 sm:p-6" data-reveal style={d(i * 60)}>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight text-brand">{f.value}</span>
              <span className="font-semibold">{f.label}</span>
            </div>
            <p className="mt-1 text-sm text-ink-2">{f.hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Features bento ───────────────────────────────────────────────────────── */
const FEATURE_ICON = { hierarchy: Network, alarms: BellRing, qr: QrCode, money: Coins, deadlines: CalendarClock, import: FileSpreadsheet } as const;
const SPAN: Record<string, string> = { hierarchy: 'lg:col-span-2', money: 'lg:col-span-2', import: 'lg:col-span-2' };

export function Features({ c }: { c: LandingCopy['features'] }) {
  return (
    <section id="features" className="scroll-mt-20 py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow={c.eyebrow} title={c.title} lead={c.lead} />
        <ul className="mt-14 grid gap-4 lg:grid-cols-3">
          {c.items.map((f, i) => {
            const Icon = FEATURE_ICON[f.key as keyof typeof FEATURE_ICON];
            return (
              <li key={f.key} className={`card card-hover group flex flex-col overflow-hidden p-6 ${SPAN[f.key] ?? ''}`} data-reveal data-spot style={d((i % 3) * 80)}>
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand transition-transform duration-300 group-hover:scale-110"><Icon className="size-5" aria-hidden /></span>
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                </div>
                <p className="mt-3 text-ink-2">{f.text}</p>
                <div className="mt-6 flex flex-1 items-end">{featureVisual(f.key, c)}</div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function featureVisual(key: string, c: LandingCopy['features']) {
  switch (key) {
    case 'hierarchy':
      return (
        <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium" aria-hidden>
          {c.chain.map((x, i) => (
            <li key={x} className="flex items-center gap-1.5">
              <span className="chip-seq rounded-lg border border-line bg-surface-2 px-2.5 py-1.5" style={d(i * 700)}>{x}</span>
              {i < c.chain.length - 1 && <ArrowRight className="size-3 text-ink-3" />}
            </li>
          ))}
        </ol>
      );
    case 'alarms':
      return (
        <div className="flex w-full items-center gap-2 text-xs" aria-hidden>
          <span className="flex items-center gap-1.5 rounded-lg bg-danger-soft px-2.5 py-1.5 font-medium text-danger"><span className="size-1.5 rounded-full bg-current" />INV-03</span>
          <span className="relative h-px flex-1 bg-gradient-to-r from-danger/40 to-brand/40">
            <span className="travel absolute inset-0"><span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-sun shadow-[0_0_10px_2px_rgb(245_165_36/0.6)]" /></span>
          </span>
          <span className="rounded-lg bg-brand-soft px-2.5 py-1.5 font-medium text-brand-ink">{c.workOrder}</span>
        </div>
      );
    case 'qr':
      return (
        <div className="relative mx-auto grid size-24 place-items-center rounded-2xl border border-line bg-surface-2" aria-hidden>
          <QrCode className="size-12 text-ink-2" />
          <span className="absolute inset-x-3 top-3 h-0.5 rounded bg-sun shadow-[0_0_12px_2px_rgb(245_165_36/0.6)] qr-scan" />
        </div>
      );
    case 'money': {
      const bars = [38, 72, 24, 88, 46, 60, 30, 54];
      return (
        <div className="flex h-24 w-full items-end gap-2" aria-hidden>
          {bars.map((h, i) => (
            <span key={i} className="bar-grow flex-1 origin-bottom rounded-t-md bg-gradient-to-t from-sun/70 to-sun" style={{ height: `${h}%`, ...d(i * 70) }} />
          ))}
        </div>
      );
    }
    case 'deadlines':
      return (
        <ul className="w-full space-y-2 text-sm" aria-hidden>
          {c.deadlines.map(([what, when], i) => (
            <li key={what} className={`flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 ${i === 0 ? 'soft-pulse' : ''}`}>
              <span>{what}</span><span className={`text-xs font-semibold ${i === 0 ? 'text-warn' : 'text-ink-3'}`}>{when}</span>
            </li>
          ))}
        </ul>
      );
    case 'import':
      return (
        <div className="flex w-full items-center gap-3" aria-hidden>
          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-ok-soft text-ok"><FileSpreadsheet className="size-7" /></span>
          <span className="h-px w-8 shrink-0 bg-line-strong" />
          <div className="flex-1 space-y-1.5">
            {[92, 78, 85, 64].map((w, i) => (
              <div key={i} className="flex items-center gap-2"><Check className="check-in size-3.5 text-ok" style={d(i * 450)} /><span className="h-2 rounded bg-surface-2" style={{ width: `${w}%` }} /></div>
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
}

/* ── Roles ─────────────────────────────────────────────────────────────────── */
const ROLE_ICON = { owner: Briefcase, technician: HardHat, viewer: Eye } as const;
const ROLE_TONE = { owner: 'bg-brand-soft text-brand', technician: 'bg-sun-soft text-sun-strong', viewer: 'bg-surface-2 text-ink-2' } as const;

export function Roles({ c }: { c: LandingCopy['roles'] }) {
  return (
    <section id="roles" className="scroll-mt-20 border-y border-line bg-surface py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow={c.eyebrow} title={c.title} lead={c.lead} />
        <ul className="mt-14 grid gap-4 md:grid-cols-3">
          {c.items.map((r, i) => {
            const k = r.key as keyof typeof ROLE_ICON;
            const Icon = ROLE_ICON[k];
            return (
              <li key={r.key} className="card card-hover flex flex-col p-6" data-reveal data-spot style={d(i * 90)}>
                <span className={`grid size-12 place-items-center rounded-2xl ${ROLE_TONE[k]}`}><Icon className="size-6" aria-hidden /></span>
                <h3 className="mt-5 text-xl font-semibold">{r.title}</h3>
                <p className="mt-2 text-ink-2">{r.text}</p>
                <ul className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
                  {r.points.map((p) => <li key={p} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-ok" aria-hidden />{p}</li>)}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ── How it works ─────────────────────────────────────────────────────────── */
export function HowItWorks({ c }: { c: LandingCopy['how'] }) {
  return (
    <section id="how" className="scroll-mt-20 py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow={c.eyebrow} title={c.title} />
        <ol className="relative mt-14 grid gap-8 md:grid-cols-3 md:gap-6">
          <span aria-hidden data-reveal className="draw-x absolute top-6 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-brand/10 via-brand/60 to-brand/10 md:block" />
          {c.steps.map((s, i) => (
            <li key={s.title} className="relative text-center" data-reveal style={d(i * 120)}>
              <span className="relative mx-auto grid size-12 place-items-center rounded-full border border-brand/30 bg-surface text-lg font-semibold text-brand shadow-sm">{i + 1}</span>
              <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-ink-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Showcase (demo screenshots in device frames) ─────────────────────────── */
export function Showcase({ c }: { c: LandingCopy['showcase'] }) {
  return (
    <section className="overflow-hidden bg-navy py-24 text-white sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <p className="eyebrow text-sun">{c.eyebrow}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{c.title}</h2>
          <p className="mt-4 text-white/65">{c.lead}</p>
        </div>
        <div className="relative mx-auto mt-14 max-w-5xl pb-8 md:pr-24" data-reveal>
          <div aria-hidden className="absolute inset-x-10 -top-10 h-64 rounded-full bg-electric/30 blur-3xl" />
          {/* Desktop frame */}
          <figure className="relative overflow-hidden rounded-2xl border border-white/15 bg-navy-2 shadow-lg">
            <div className="flex h-8 items-center gap-1.5 border-b border-white/10 px-3" aria-hidden>
              <span className="size-2.5 rounded-full bg-white/20" /><span className="size-2.5 rounded-full bg-white/20" /><span className="size-2.5 rounded-full bg-white/20" />
            </div>
            <Image src="/showcase/desktop-dashboard.webp" alt={c.desktopAlt} width={2400} height={1500} sizes="(min-width: 1024px) 860px, 100vw" className="h-auto w-full" />
          </figure>
          {/* Phone frame */}
          <figure className="animate-float absolute -right-2 -bottom-2 w-[30%] max-w-[230px] min-w-[120px] rounded-[2rem] border-[6px] border-[#1b2a44] bg-navy shadow-lg md:right-0">
            <Image src="/showcase/phone-my-work.webp" alt={c.phoneAlt} width={900} height={1948} sizes="230px" className="h-auto w-full rounded-[1.6rem]" />
          </figure>
        </div>
      </div>
    </section>
  );
}

/* ── FAQ ─────────────────────────────────────────────────────────────────── */
export function Faq({ c }: { c: LandingCopy['faq'] }) {
  return (
    <section id="faq" className="scroll-mt-20 py-24 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 lg:grid-cols-[1fr_1.6fr]">
        <SectionHead eyebrow={c.eyebrow} title={c.title} center={false} />
        <div className="space-y-3">
          {c.items.map((f, i) => (
            <details key={f.q} className="faq card group p-0" data-reveal style={d(i * 50)} open={i === 0}>
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-semibold">
                {f.q}
                <Plus className="faq-icon size-5 shrink-0 text-brand" aria-hidden />
              </summary>
              <div className="faq-body px-5 pb-5 text-ink-2">{f.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Final CTA ─────────────────────────────────────────────────────────────── */
export function FinalCta({ c }: { c: LandingCopy['cta'] }) {
  return (
    <section className="px-4 pb-24">
      <div className="hero-bg relative mx-auto max-w-6xl overflow-hidden rounded-3xl px-6 py-16 text-center text-white sm:px-12 sm:py-20" data-reveal>
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div aria-hidden className="animate-glow absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-sun/30 blur-3xl" />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">{c.title}</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">{c.lead}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/sign-up" className="btn btn-lg btn-sun btn-shine">{c.primary}<ArrowRight className="size-4" aria-hidden /></Link>
            <a href={DEMO_URL} className="btn btn-lg btn-ghost-dark">{c.secondary}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Footer ─────────────────────────────────────────────────────────────────── */
export function SiteFooter({ c, signIn }: { c: LandingCopy['footer']; signIn: string }) {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Brand />
          <p className="mt-3 max-w-xs text-sm text-ink-2">{c.tagline}</p>
        </div>
        <nav aria-label={c.product}>
          <p className="text-sm font-semibold">{c.product}</p>
          <ul className="mt-3 space-y-1 text-sm text-ink-2">
            <li><a className="inline-flex min-h-9 items-center hover:text-ink" href={DEMO_URL}>{c.demo}</a></li>
            <li><Link className="inline-flex min-h-9 items-center hover:text-ink" href="/sign-in">{signIn}</Link></li>
          </ul>
        </nav>
        <nav aria-label={c.legal}>
          <p className="text-sm font-semibold">{c.legal}</p>
          <ul className="mt-3 space-y-1 text-sm text-ink-2">
            <li><Link className="inline-flex min-h-9 items-center hover:text-ink" href="/privacy">{c.privacy}</Link></li>
            <li><Link className="inline-flex min-h-9 items-center hover:text-ink" href="/terms">{c.terms}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-ink-3">© {new Date().getFullYear()} SolarOps. {c.rights}</div>
    </footer>
  );
}
