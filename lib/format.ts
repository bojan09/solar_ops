// Deterministic number formatting (same output on server and in every browser).
// Intl's 'mk-MK' data is missing in some browsers and falls back to English separators, which breaks hydration.
import type { Lang } from '@/lib/i18n';

// decimals: fixed number of decimals, or 'auto' = up to 2, trailing zeros dropped (2400 → "2.400", 2400.5 → "2.400,5").
export function formatNumber(n: number, lang: Lang, decimals: number | 'auto' = 'auto'): string {
  const d = decimals === 'auto' ? 2 : decimals;
  let [int, frac = ''] = Math.abs(n).toFixed(d).split('.');
  if (decimals === 'auto') frac = frac.replace(/0+$/, '');
  const group = lang === 'mk' ? '.' : ',';
  const dec = lang === 'mk' ? ',' : '.';
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  return `${n < 0 ? '−' : ''}${int}${frac ? dec + frac : ''}`;
}
