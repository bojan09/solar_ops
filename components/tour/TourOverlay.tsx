'use client';
// The guided-tour overlay: dims the page, lights up one element at a time and explains it in a small dialog.
// Loaded only when a tour starts. Keyboard: Esc closes, ←/→ step, Tab stays inside the dialog. Respects reduced motion.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export type TourStep = { target: string | null; title: string; body: string };
export type TourLabels = { next: string; back: string; done: string; close: string; step: string };

type Box = { top: number; left: number; width: number; height: number } | null;
const PAD = 6;
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const find = (target: string | null) => (target ? [...document.querySelectorAll(`[data-tour="${target}"]`)].find(visible) ?? null : null);

export default function TourOverlay({ steps: all, labels, onClose }: { steps: TourStep[]; labels: TourLabels; onClose: () => void }) {
  // Steps whose element is on this screen; found once the page has finished streaming in.
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box>(null);
  const [card, setCard] = useState<{ top: number; left: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const titleId = useId(); const bodyId = useId();

  useEffect(() => {
    let tries = 0;
    const t = setInterval(() => {
      tries += 1;
      if (document.querySelector('[aria-busy="true"]') && tries < 50) return;
      clearInterval(t);
      const ok = all.filter((s) => !s.target || find(s.target));
      if (ok.length) setSteps(ok); else onClose();
    }, 100);
    return () => clearInterval(t);
  }, [all, onClose]);

  const step = steps?.[i] ?? null;
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const measure = useCallback(() => {
    if (!step) return;
    const el = find(step.target);
    const r = el?.getBoundingClientRect();
    const b: Box = r ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
    setBox(b);
    const c = cardRef.current; if (!c) return;
    const vw = window.innerWidth; const vh = window.innerHeight; const cw = c.offsetWidth; const ch = c.offsetHeight;
    if (!b) { setCard(null); return; } // no element (intro step): centred by CSS
    // Phone: full width, at the top or bottom edge, away from the element.
    if (vw < 640) { setCard({ top: b.top + b.height / 2 > vh / 2 ? 8 : vh - ch - 8, left: 8 }); return; }
    // A tall element (the sidebar menu): the dialog goes beside it.
    if (b.height > vh * 0.5) {
      const right = b.left + b.width + 12; const left = b.left - cw - 12;
      setCard({ top: Math.min(Math.max(8, b.top + 24), vh - ch - 8), left: right + cw <= vw - 8 ? right : Math.max(8, left) });
      return;
    }
    const below = b.top + b.height + 12; const above = b.top - ch - 12;
    const top = below + ch <= vh - 8 ? below : above >= 8 ? above : Math.max(8, vh - ch - 8);
    const left = Math.min(Math.max(8, b.left), vw - cw - 8);
    setCard({ top, left });
  }, [step]);

  // Bring the element into view, then place the light and the dialog; follow scrolling and resizing.
  useLayoutEffect(() => {
    if (!step) return;
    const el = find(step.target);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 64 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    on();
    const settle = setTimeout(on, reduced ? 0 : 350);
    window.addEventListener('scroll', on, { passive: true, capture: true });
    window.addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); window.removeEventListener('scroll', on, { capture: true }); window.removeEventListener('resize', on); };
  }, [step, measure, reduced]);

  // Focus the dialog's main button on each step; give focus back to where it was when the tour ends.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => before?.focus?.();
  }, []);
  useEffect(() => { primary.current?.focus({ preventScroll: true }); }, [i, steps]);

  const last = steps ? i === steps.length - 1 : false;
  const next = useCallback(() => (last ? onClose() : setI((n) => n + 1)), [last, onClose]);
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
      else if (e.key === 'Tab') {
        const f = [...(cardRef.current?.querySelectorAll<HTMLElement>('button') ?? [])];
        if (!f.length) return;
        const at = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [next, back, onClose]);

  if (!steps || !step) return null;
  const move = reduced ? '' : 'transition-all duration-300 ease-out';
  const pos = card ? { top: card.top, left: card.left } : undefined;
  return (
    <div className="fixed inset-0 z-[60]" data-testid="tour">
      {/* Blocks the page while the tour runs; the light is a hole cut by a huge shadow. */}
      <div className="absolute inset-0" aria-hidden onClick={(e) => e.stopPropagation()} />
      <div aria-hidden className={`pointer-events-none fixed rounded-xl ring-2 ring-sun ${move}`}
        style={box ? { ...box, boxShadow: '0 0 0 9999px rgb(2 6 23 / 0.6)' } : { top: '50%', left: '50%', width: 0, height: 0, boxShadow: '0 0 0 9999px rgb(2 6 23 / 0.6)' }} />
      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId}
        className={`card fixed z-[61] w-auto max-w-sm p-5 shadow-xl ${pos ? move : 'inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-96 sm:-translate-x-1/2 sm:-translate-y-1/2'}`}
        style={pos ? { ...pos, width: 'min(24rem, calc(100vw - 16px))' } : undefined}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium text-ink-3">{labels.step.replace('{n}', String(i + 1)).replace('{t}', String(steps.length))}</p>
          <button type="button" onClick={onClose} className="-mt-1 -mr-1 grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink" aria-label={labels.close}><X className="size-4" aria-hidden /></button>
        </div>
        <h2 id={titleId} className="mt-1 text-lg font-semibold">{step.title}</h2>
        <p id={bodyId} className="mt-1.5 text-sm text-ink-2">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="flex gap-1" aria-hidden>{steps.map((_, n) => <span key={n} className={`h-1.5 rounded-full ${move} ${n === i ? 'w-4 bg-brand' : 'w-1.5 bg-line-strong'}`} />)}</span>
          <span className="flex gap-2">
            {i > 0 && <button type="button" className="btn btn-sm" onClick={back}>{labels.back}</button>}
            <button ref={primary} type="button" className="btn btn-sm btn-primary" onClick={next}>{last ? labels.done : labels.next}</button>
          </span>
        </div>
      </div>
    </div>
  );
}
