// Deterministic number formatting (same output on server and in every browser).
// Intl's 'mk-MK' data is missing in some browsers and falls back to English separators, which breaks hydration.
import type { Lang } from '@/lib/i18n';

export function formatNumber(n: number, lang: Lang, decimals = 0): string {
  const [int, frac] = Math.abs(n).toFixed(decimals).split('.');
  const group = lang === 'mk' ? '.' : ',';
  const dec = lang === 'mk' ? ',' : '.';
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  return `${n < 0 ? '−' : ''}${grouped}${frac ? dec + frac : ''}`;
}
