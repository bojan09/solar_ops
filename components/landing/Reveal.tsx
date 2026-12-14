'use client';
// Scroll reveal for [data-reveal] elements, ~1 kB, no animation library. Content is visible without JavaScript;
// this opts the page in (adds .js-reveal) and reveals each element once when it enters the viewport.
// Use data-reveal only below the fold so nothing visible on load ever blinks.
// Also feeds the cursor position to [data-spot] cards (fine pointers only) for the hover spotlight.
import { useEffect } from 'react';

export function Reveal() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    // Anything already on screen is shown immediately (no blink), the rest waits for its turn.
    const vh = window.innerHeight;
    els.forEach((el) => { if (el.getBoundingClientRect().top < vh) el.classList.add('is-in'); });
    root.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach((el) => { if (!el.classList.contains('is-in')) io.observe(el); });
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const spot = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-spot]'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    if (fine) document.addEventListener('pointermove', spot, { passive: true });
    return () => { io.disconnect(); root.classList.remove('js-reveal'); document.removeEventListener('pointermove', spot); };
  }, []);
  return null;
}
