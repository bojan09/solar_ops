'use client';
// Hero "live product" card: tells the core story in four beats — all inverters running → INV-03 alarm →
// work order assigned → resolved with the lost money counted. Motion is loaded lazily (LazyMotion + m) and
// honours reduced motion; the cycle pauses when the card is off-screen or the tab is hidden.
import { useEffect, useRef, useState } from 'react';
import { LazyMotion, domAnimation, AnimatePresence, MotionConfig, useReducedMotion, useInView } from 'motion/react';
import * as m from 'motion/react-m';
import { AlertTriangle, CheckCircle2, Wrench, Zap } from 'lucide-react';
import type { LandingCopy } from '@/lib/copy/landing';
import type { Lang } from '@/lib/i18n';
import { formatNumber } from '@/lib/format';

type Beat = 0 | 1 | 2 | 3;
const BEAT_MS = 2600;
const INVERTERS = ['INV-01', 'INV-02', 'INV-03', 'INV-04'];
// A gentle afternoon production curve (normalised 0..1) for the sparkline.
const CURVE = [0.05, 0.12, 0.26, 0.42, 0.58, 0.71, 0.82, 0.9, 0.95, 0.97, 0.93, 0.86, 0.9, 0.84];

export function HeroPreview({ c, lang }: { c: LandingCopy['preview']; lang: Lang }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const [beat, setBeat] = useState<Beat>(0);

  useEffect(() => {
    if (reduce || !inView) return;
    const id = window.setInterval(() => { if (!document.hidden) setBeat((b) => ((b + 1) % 4) as Beat); }, BEAT_MS);
    return () => window.clearInterval(id);
  }, [reduce, inView]);

  const shown: Beat = reduce ? 3 : beat;
  const status = (inv: string) => (inv !== 'INV-03' || shown === 0 ? 'ok' : shown === 1 ? 'alarm' : shown === 2 ? 'fixing' : 'fixed');
  const power = shown === 1 || shown === 2 ? 0.87 : 1.14;
  const lost = shown >= 2 ? 3480 : shown === 1 ? 1260 : 0;

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
        <div ref={ref} role="img" aria-label={c.a11y} className="glass relative w-full max-w-md rounded-3xl bg-navy/70 p-4 text-white shadow-lg sm:p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">{c.plant}</div>
              <div className="text-xs text-white/60">{c.size}</div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">
              <span className="animate-pulse-dot size-1.5 rounded-full bg-emerald-400" />{c.live}
            </span>
          </div>

          {/* Power + sparkline */}
          <div className="mt-4 grid grid-cols-[auto_1fr] items-end gap-4">
            <div>
              <div className="text-[11px] tracking-wide text-white/60 uppercase">{c.power}</div>
              <div className="tabular flex items-baseline gap-1 text-3xl font-semibold">
                <AnimatePresence mode="popLayout" initial={false}>
                  <m.span key={power} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
                    {formatNumber(power, lang, 2)}
                  </m.span>
                </AnimatePresence>
                <span className="text-sm font-medium text-white/60">MW</span>
              </div>
            </div>
            <Sparkline dip={shown === 1 || shown === 2} />
          </div>

          {/* Inverter grid */}
          <div className="mt-4 text-[11px] tracking-wide text-white/60 uppercase">{c.inverters}</div>
          <ul className="mt-2 grid grid-cols-4 gap-2">
            {INVERTERS.map((inv) => {
              const s = status(inv);
              return (
                <li key={inv} className="relative overflow-hidden rounded-xl border border-white/10 bg-navy-2 p-2">
                  <m.span
                    className="absolute inset-0"
                    animate={{ opacity: s === 'alarm' ? 1 : s === 'fixing' ? 0.8 : 0 }}
                    style={{ background: s === 'fixing' ? 'rgb(245 165 36 / 0.18)' : 'rgb(248 113 113 / 0.2)' }}
                  />
                  <div className="relative flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${s === 'alarm' ? 'bg-red-400' : s === 'fixing' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                    <span className="tabular text-[11px] font-medium">{inv}</span>
                  </div>
                  <div className="relative mt-1 text-[10px] text-white/60">
                    {s === 'alarm' ? c.alarm : s === 'fixing' ? c.fixing : s === 'fixed' ? c.fixed : c.ok}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Event line */}
          <div className="mt-4 h-12">
            <AnimatePresence mode="wait" initial={false}>
              {shown > 0 && (
                <m.div
                  key={shown}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
                  className={`flex h-12 items-center gap-2.5 rounded-xl border px-3 text-sm ${
                    shown === 1 ? 'border-red-400/30 bg-red-500/10 text-red-200' : shown === 2 ? 'border-amber-400/30 bg-amber-400/10 text-amber-100' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-100'
                  }`}
                >
                  {shown === 1 ? <AlertTriangle className="size-4 shrink-0" aria-hidden /> : shown === 2 ? <Wrench className="size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="size-4 shrink-0" aria-hidden />}
                  <span className="truncate">{shown === 1 ? c.alarmText : shown === 2 ? c.orderText : c.fixedText}</span>
                </m.div>
              )}
              {shown === 0 && (
                <m.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-12 items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white/70">
                  <Zap className="size-4 shrink-0 text-amber-300" aria-hidden />
                  <span className="truncate">{c.today}: 4 / 4 {c.ok.toLowerCase()}</span>
                </m.div>
              )}
            </AnimatePresence>
          </div>

          {/* Lost money */}
          <div className="mt-3 flex items-center justify-between rounded-xl bg-black/20 px-3 py-2 text-xs">
            <span className="text-white/60">{c.lost}</span>
            <span className="tabular font-semibold text-amber-200">{lost ? `${formatNumber(-lost, lang)} ${c.currency}` : `0 ${c.currency}`}</span>
          </div>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

function Sparkline({ dip }: { dip: boolean }) {
  const w = 200, h = 56;
  const pts = CURVE.map((v, i) => {
    const vv = dip && i >= CURVE.length - 3 ? v * 0.76 : v;
    return [(i / (CURVE.length - 1)) * w, h - 4 - vv * (h - 10)] as const;
  });
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-14 w-full" aria-hidden>
      <defs>
        <linearGradient id="hp-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5a524" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#f5a524" stopOpacity="0" />
        </linearGradient>
      </defs>
      <m.path d={area} fill="url(#hp-area)" animate={{ d: area }} />
      <m.path d={line} fill="none" stroke="#ffc24d" strokeWidth="2" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: 'easeOut' }} />
    </svg>
  );
}
