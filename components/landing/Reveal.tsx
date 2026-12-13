'use client';
// Scroll reveal for [data-reveal] elements, ~1 kB, no animation library. Content is visible without JavaScript;
// this opts the page in (adds .js-reveal) and reveals each element once when it enters the viewport.
// Use data-reveal only below the fold so nothing visible on load ever blinks.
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
    return () => { io.disconnect(); root.classList.remove('js-reveal'); };
  }, []);
  return null;
}
