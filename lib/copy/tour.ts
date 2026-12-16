// Guided-tour text (the steps themselves live in lib/tours.ts).
import type { Lang } from '@/lib/i18n';

const mk = {
  next: 'Следно', back: 'Назад', done: 'Готово', close: 'Затвори тура', step: 'Чекор {n} од {t}',
  offerTitle: 'Нови сте тука?', offerBody: 'Кратка тура ви го покажува прегледот за помалку од минута.', offerStart: 'Покажи ми', offerLater: 'Не сега',
  showMe: 'Покажи ми на екранот',
};
export type TourCopy = typeof mk;
const en: TourCopy = {
  next: 'Next', back: 'Back', done: 'Done', close: 'Close tour', step: 'Step {n} of {t}',
  offerTitle: 'New here?', offerBody: 'A short tour shows you the overview in under a minute.', offerStart: 'Show me', offerLater: 'Not now',
  showMe: 'Show me on screen',
};
export const tourCopy = (lang: Lang) => (lang === 'en' ? en : mk);
