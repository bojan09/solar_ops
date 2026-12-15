// Help screens (the articles themselves are in lib/help). Macedonian is the source; English mirrors it.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Помош', lead: 'Како функционира SolarOps – написи за вашата улога.',
  search: 'Пребарај во помошта', searchPh: 'на пр. налог, QR, без интернет', go: 'Барај', clear: 'Сите написи',
  results: 'Резултати за „{q}“', none: 'Ништо не е пронајдено. Пробајте со други или помалку зборови.',
  kinds: { start: 'Почеток', daily: 'Секојдневна работа', setup: 'Поставување', account: 'Сметка и известувања' } as Record<string, string>,
  back: 'Помош', related: 'Поврзани написи', print: 'Печати / PDF', thisPage: 'Помош за оваа страница', forRole: 'За: {roles}',
  roles: { owner: 'сопственик', technician: 'техничар', viewer: 'набљудувач' } as Record<string, string>,
};
export type HelpCopy = typeof mk;

const en: HelpCopy = {
  title: 'Help', lead: 'How SolarOps works – articles for your role.',
  search: 'Search help', searchPh: 'e.g. work order, QR, offline', go: 'Search', clear: 'All articles',
  results: 'Results for “{q}”', none: 'Nothing found. Try other or fewer words.',
  kinds: { start: 'Getting started', daily: 'Daily work', setup: 'Setting up', account: 'Account and notifications' },
  back: 'Help', related: 'Related articles', print: 'Print / PDF', thisPage: 'Help for this page', forRole: 'For: {roles}',
  roles: { owner: 'owner', technician: 'technician', viewer: 'viewer' },
};
export const helpCopy = (lang: Lang) => (lang === 'en' ? en : mk);
