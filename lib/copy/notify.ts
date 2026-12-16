// Notifications copy. Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Известувања', lead: 'Нови налози, завршени налози, критични дефекти и дневен преглед.', bell: 'Известувања ({n} непрочитани)', bellNone: 'Известувања',
  markAll: 'Означи ги сите како прочитани', none: 'Нема известувања.', noneLead: 'Тука ќе се појават нови налози, завршени налози и критични дефекти.',
  pushTitle: 'Известувања на овој уред', pushLead: 'Добивајте известувања на телефонот или компјутерот и кога апликацијата е затворена.',
  pushOn: 'Вклучени на овој уред', pushOff: 'Исклучени на овој уред', enable: 'Вклучи', disable: 'Исклучи', working: 'Се зачувува…',
  pushDenied: 'Прелистувачот ги блокира известувањата за оваа страница. Дозволете ги во поставките на прелистувачот.',
  pushUnsupported: 'Овој прелистувач не поддржува известувања. На iPhone прво додајте ја апликацијата на почетниот екран (Сподели → Додај на почетен екран).',
  pushError: 'Не успеа. Обидете се повторно.',
  kinds: { wo_assigned: 'Налог', wo_completed: 'Завршен налог', fault_critical: 'Критичен дефект', daily_digest: 'Дневен преглед', academy_assigned: 'Академија' } as Record<string, string>,
  done: 'Означено.',
};
export type NotifyCopy = typeof mk;

const en: NotifyCopy = {
  title: 'Notifications', lead: 'New work orders, completed work orders, critical faults and a daily summary.', bell: 'Notifications ({n} unread)', bellNone: 'Notifications',
  markAll: 'Mark all as read', none: 'No notifications.', noneLead: 'New work orders, completed work orders and critical faults will appear here.',
  pushTitle: 'Notifications on this device', pushLead: 'Get notified on your phone or computer even when the app is closed.',
  pushOn: 'On for this device', pushOff: 'Off for this device', enable: 'Turn on', disable: 'Turn off', working: 'Saving…',
  pushDenied: 'The browser blocks notifications for this site. Allow them in the browser settings.',
  pushUnsupported: 'This browser does not support notifications. On iPhone, add the app to the Home Screen first (Share → Add to Home Screen).',
  pushError: 'That did not work. Try again.',
  kinds: { wo_assigned: 'Work order', wo_completed: 'Completed work order', fault_critical: 'Critical fault', daily_digest: 'Daily summary', academy_assigned: 'Academy' },
  done: 'Marked.',
};
export const notifyCopy = (lang: Lang) => (lang === 'en' ? en : mk);
