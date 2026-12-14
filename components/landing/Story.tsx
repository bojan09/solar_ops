'use client';
// Scroll story: one stop followed from alarm to money. Desktop: the steps scroll on the left while a pinned mock
// screen on the right changes with the step in the middle of the viewport. Phones: each step shows its own mock
// right under its text (no pinning). The mock is decorative (aria-hidden); the step texts carry the content.
// Reduced motion: no transitions and the money figure shows its final value.
import { useEffect, useRef, useState } from 'react';
import { BellRing, Camera, Check, CheckCircle2, ClipboardList, Coins, QrCode, TriangleAlert, WifiOff } from 'lucide-react';
import type { LandingCopy } from '@/lib/copy/landing';
import type { Lang } from '@/lib/i18n';
import { formatNumber } from '@/lib/format';

type C = LandingCopy['story'];
const ICONS = [BellRing, TriangleAlert, ClipboardList, QrCode, CheckCircle2, Coins];
const LOSS_MKD = 7080;

function useCountUp(target: number, run: boolean) {
  const [v, setV] = useState(target);
  useEffect(() => {
    if (!run || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 1400); setV(Math.round(target * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target]);
  return v;
}

function Panel({ i, u, lang, active }: { i: number; u: C['ui']; lang: Lang; active: boolean }) {
  const mkd = useCountUp(LOSS_MKD, i === 5 && active);
  const fmt = (n: number) => formatNumber(n, lang, 0);
  const tone = ['bg-danger-soft text-danger', 'bg-surface-2 text-ink-2', 'bg-warn-soft text-warn'];
  switch (i) {
    case 0: return (
      <div className="space-y-2">
        <p className="text-xs font-medium text-ink-3">{u.alarms}</p>
        {u.alarmRows.map(([dev, what, sev], k) => (
          <div key={dev} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm ${k === 0 ? 'border-danger/40 bg-danger-soft/60' : 'border-line bg-surface'}`}>
            <span className="font-semibold">{dev}</span><span className="min-w-0 flex-1 truncate text-ink-2">{what}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[k]}`}>{sev}</span>
          </div>
        ))}
        <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-danger"><TriangleAlert className="size-3.5" />{u.toFault} →</p>
      </div>
    );
    case 1: return (
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2 text-xs"><span className="font-semibold text-ink-3">{u.fault}</span><span className="rounded-full bg-danger-soft px-2 py-0.5 font-semibold text-danger">{u.critical}</span></div>
        <p className="text-lg font-semibold">{u.faultTitle}</p>
        <div className="flex flex-wrap gap-1.5 text-xs font-medium">{['BT02', 'BT02-A', 'BT02-A-INV03'].map((x) => <span key={x} className="rounded-lg border border-line bg-surface-2 px-2 py-1">{x}</span>)}</div>
        <p className="text-sm text-ink-2">{u.equipment}</p>
        <p className="border-t border-line pt-3 text-xs text-ink-3">{u.history}</p>
      </div>
    );
    case 2: return (
      <div className="relative space-y-3">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-xs"><span className="font-semibold text-ink-3">{u.wo}</span><span className="rounded-full bg-warn-soft px-2 py-0.5 font-semibold text-warn">{u.high}</span></div>
          <p className="mt-2 text-lg font-semibold">{u.woTitle}</p>
          <div className="mt-3 flex items-center gap-2 text-sm text-ink-2"><span className="grid size-7 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">MP</span>{u.assignee}<span className="ml-auto text-xs font-semibold text-warn">{u.due}</span></div>
        </div>
        <div className={`flex items-center gap-3 rounded-2xl bg-navy px-4 py-3 text-sm text-white shadow-lg transition-all duration-700 ${active ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`} style={{ transitionDelay: '350ms' }}>
          <span className="grid size-8 place-items-center rounded-xl bg-sun text-navy"><BellRing className="size-4" /></span>{u.push}
        </div>
      </div>
    );
    case 3: return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 font-semibold text-ok"><QrCode className="size-3.5" />{u.scan}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-1 font-semibold text-warn"><WifiOff className="size-3.5" />{u.offline}</span>
        </div>
        <p className="text-xs font-medium text-ink-3">{u.photos}</p>
        <div className="grid grid-cols-3 gap-2">
          {['from-sky-400 to-blue-700', 'from-amber-300 to-orange-600', 'from-slate-400 to-slate-700'].map((g, k) => (
            <span key={g} className={`grid aspect-square place-items-center rounded-xl bg-gradient-to-br ${g} text-white/80 transition-all duration-500 ${active ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`} style={{ transitionDelay: `${200 + k * 150}ms` }}><Camera className="size-5" /></span>
          ))}
        </div>
      </div>
    );
    case 4: return (
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2 text-xs"><span className="font-semibold text-ink-3">{u.wo}</span><span className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 font-semibold text-ok"><Check className="size-3" />{u.closed}</span></div>
        <p className="rounded-xl bg-surface-2 p-3 text-sm text-ink-2">{u.note}</p>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ok"><CheckCircle2 className="size-3.5" />{u.checked}</p>
      </div>
    );
    default: return (
      <div className="rounded-2xl border border-line bg-surface p-5 text-center">
        <p className="text-sm font-medium text-ink-3">{u.loss}</p>
        <p className="mt-1 text-5xl font-semibold tracking-tight text-danger">≈ {fmt(mkd)} <span className="text-2xl">{u.currency}</span></p>
        <p className="mt-2 text-sm text-ink-2">{u.lossDetail}</p>
        <div className="mt-4 flex h-16 items-end gap-1.5" aria-hidden>
          {[62, 70, 66, 74, 12, 8, 58, 71, 68].map((h, k) => <span key={k} className={`flex-1 rounded-t-md ${k === 4 || k === 5 ? 'bg-danger/70' : 'bg-brand/70'}`} style={{ height: `${h}%` }} />)}
        </div>
      </div>
    );
  }
}

export function Story({ c, lang }: { c: C; lang: Lang }) {
  const [on, setOn] = useState(0);
  const steps = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.step));
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="story" className="scroll-mt-20 border-y border-line bg-surface py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <p className="eyebrow text-brand">{c.eyebrow}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{c.title}</h2>
          <p className="mt-4 text-lg text-pretty text-ink-2">{c.lead}</p>
        </div>
        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <ol className="flex flex-col gap-10 lg:gap-0">
            {c.steps.map((s, i) => {
              const Icon = ICONS[i];
              return (
                <li key={s.title} ref={(el) => { steps.current[i] = el; }} data-step={i} className="flex flex-col justify-center lg:min-h-[52vh]">
                  {/* Inactive steps recede by colour (tertiary ink still clears contrast), never by opacity. */}
                  <div>
                    <span className="flex items-center gap-3">
                      <span className={`grid size-10 place-items-center rounded-xl transition-colors duration-500 ${on === i ? 'bg-brand text-on-brand' : 'bg-brand-soft text-brand'}`}><Icon className="size-5" aria-hidden /></span>
                      <span className="text-sm font-semibold text-ink-3">{String(i + 1).padStart(2, '0')} / {String(c.steps.length).padStart(2, '0')}</span>
                    </span>
                    <h3 className={`mt-4 text-2xl font-semibold tracking-tight transition-colors duration-500 ${on === i ? '' : 'lg:text-ink-3'}`}>{s.title}</h3>
                    <p className={`mt-2 max-w-md text-lg transition-colors duration-500 ${on === i ? 'text-ink-2' : 'text-ink-2 lg:text-ink-3'}`}>{s.text}</p>
                  </div>
                  <div className="mt-6 rounded-3xl border border-line bg-surface-2 p-4 lg:hidden" aria-hidden><Panel i={i} u={c.ui} lang={lang} active /></div>
                </li>
              );
            })}
          </ol>
          <div className="hidden lg:block" aria-hidden>
            <div className="sticky top-28">
              <div className="rounded-[2rem] border border-line bg-surface-2 p-3 shadow-md">
                <div className="flex items-center gap-2 px-3 pt-1 pb-3 text-xs text-ink-3">
                  <span className="size-2 rounded-full bg-ok" /><span className="font-semibold text-ink-2">SolarOps</span><span>· {c.ui.app}</span>
                </div>
                <div className="relative h-[380px] overflow-hidden rounded-3xl bg-page p-5">
                  {c.steps.map((s, i) => (
                    <div key={s.title} className="story-panel absolute inset-5 flex flex-col justify-center" data-on={on === i}><Panel i={i} u={c.ui} lang={lang} active={on === i} /></div>
                  ))}
                </div>
                <div className="flex justify-center gap-1.5 pt-3">
                  {c.steps.map((s, i) => <span key={s.title} className={`h-1.5 rounded-full transition-all duration-500 ${on === i ? 'w-6 bg-brand' : 'w-1.5 bg-line-strong'}`} />)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
