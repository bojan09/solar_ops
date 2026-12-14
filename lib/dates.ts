// Dates shown in the plant's time zone (server-rendered only).
import type { Lang } from '@/lib/i18n';
const TZ = 'Europe/Skopje';
export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
export const fmtDate = (lang: Lang) => (d: string) => new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { dateStyle: 'medium', timeZone: TZ }).format(new Date(d.length === 10 ? `${d}T12:00:00Z` : d));
export const fmtDateTime = (lang: Lang) => (d: string) => new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(d));
// Current instant (server components render per request; kept out of render bodies for the purity lint).
export const nowMs = () => Date.now();
