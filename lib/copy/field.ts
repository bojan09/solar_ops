// Field mode (works offline) and the offline page. Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Терен', lead: 'Вашите налози и пријава на дефект – работи и без интернет. Промените се испраќаат кога ќе има врска.',
  online: 'Поврзано', offline: 'Без интернет', syncing: 'Се испраќа…', pending: '{n} чекаат', conflicts: '{n} за проверка', syncNow: 'Испрати сега',
  snapshotAt: 'Податоци од {time}', noSnapshot: 'Отворете ја оваа страница еднаш со интернет за да се зачуваат налозите на телефонот.',
  myOrders: 'Мои налози', noOrders: 'Немате отворени налози.', due: 'рок {date}', overdue: 'задоцнет',
  actions: { accepted: 'Прифати', in_progress: 'Започни', paused: 'Паузирај', completed: 'Заврши' } as Record<string, string>,
  completeNote: 'Најмалку 10 зборови што е сработено', wordsCount: '{n} / {min} зборови', comment: 'Коментар', commentPh: 'Белешка за налогот…', send: 'Додај', photo: 'Фотографија', photoQueued: 'Фотографијата е зачувана за испраќање.',
  queued: 'Зачувано. Ќе се испрати кога ќе има врска.', sent: 'Испратено.',
  report: 'Пријави дефект', plant: 'Централа', position: 'Позиција (код, опционално)', faultTitle: 'Наслов', description: 'Опис', severity: 'Тежина',
  severities: { minor: 'Мал', major: 'Значаен', critical: 'Критичен – не произведува' } as Record<string, string>,
  outbox: 'Чекаат испраќање', outboxEmpty: 'Сè е испратено.', discard: 'Отфрли', applyAgain: 'Примени пак',
  kinds: { wo_transition: 'Статус', wo_comment: 'Коментар', report_fault: 'Дефект', upload: 'Фотографија' } as Record<string, string>,
  conflict: { status: 'Налогот во меѓувреме е „{status}“. Вашата промена не е применета.', reassigned: 'Налогот е доделен на друг. Вашата промена не е применета.' } as Record<string, string>,
  failed: 'Одбиено: {error}', statuses: { open: 'Отворен', assigned: 'Доделен', accepted: 'Прифатен', in_progress: 'Во тек', paused: 'Паузиран', completed: 'Завршен', closed: 'Затворен', cancelled: 'Откажан' } as Record<string, string>,
  priorities: { low: 'Низок', medium: 'Среден', high: 'Висок', critical: 'Критичен' } as Record<string, string>,
  errors: { note: 'Напишете најмалку 10 зборови што е сработено.', title: 'Внесете наслов (3–160 знаци).', plant: 'Изберете централа.', position: 'Позиција со тој код не постои.', completion_note: 'Напишете најмалку 10 зборови што е сработено.', forbidden: 'Немате дозвола.', not_found: 'Не е пронајдено.', transition: 'Оваа промена на статус не е дозволена.' } as Record<string, string>,
  signOutPending: 'Имате {n} неиспратени промени на овој телефон. Ако се одјавите, ќе се изгубат. Продолжи?',
  offlineTitle: 'Нема интернет', offlineLead: 'Оваа страница не е зачувана на телефонот. Теренскиот режим работи и без интернет.', openField: 'Отвори Терен', retry: 'Обиди се повторно',
  install: 'Додај на почетен екран',
};
export type FieldCopy = typeof mk;

const en: FieldCopy = {
  title: 'Field', lead: 'Your work orders and fault reporting – works without internet. Changes are sent when there is a connection.',
  online: 'Online', offline: 'Offline', syncing: 'Sending…', pending: '{n} waiting', conflicts: '{n} to check', syncNow: 'Send now',
  snapshotAt: 'Data from {time}', noSnapshot: 'Open this page once with internet so your work orders are saved on the phone.',
  myOrders: 'My work orders', noOrders: 'You have no open work orders.', due: 'due {date}', overdue: 'overdue',
  actions: { accepted: 'Accept', in_progress: 'Start', paused: 'Pause', completed: 'Complete' },
  completeNote: 'At least 10 words on what was done', wordsCount: '{n} / {min} words', comment: 'Comment', commentPh: 'Note on the work order…', send: 'Add', photo: 'Photo', photoQueued: 'Photo saved for sending.',
  queued: 'Saved. It will be sent when there is a connection.', sent: 'Sent.',
  report: 'Report a fault', plant: 'Plant', position: 'Position (code, optional)', faultTitle: 'Title', description: 'Description', severity: 'Severity',
  severities: { minor: 'Minor', major: 'Major', critical: 'Critical – not producing' },
  outbox: 'Waiting to be sent', outboxEmpty: 'Everything is sent.', discard: 'Discard', applyAgain: 'Apply again',
  kinds: { wo_transition: 'Status', wo_comment: 'Comment', report_fault: 'Fault', upload: 'Photo' },
  conflict: { status: 'The work order is now “{status}”. Your change was not applied.', reassigned: 'The work order was given to someone else. Your change was not applied.' },
  failed: 'Refused: {error}', statuses: { open: 'Open', assigned: 'Assigned', accepted: 'Accepted', in_progress: 'In progress', paused: 'Paused', completed: 'Completed', closed: 'Closed', cancelled: 'Cancelled' },
  priorities: { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' },
  errors: { note: 'Write at least 10 words on what was done.', title: 'Enter a title (3–160 characters).', plant: 'Choose a plant.', position: 'No position with that code.', completion_note: 'Write at least 10 words on what was done.', forbidden: 'You do not have permission.', not_found: 'Not found.', transition: 'This status change is not allowed.' },
  signOutPending: 'You have {n} unsent changes on this phone. Signing out will lose them. Continue?',
  offlineTitle: 'No internet', offlineLead: 'This page is not saved on the phone. Field mode works without internet.', openField: 'Open Field', retry: 'Try again',
  install: 'Add to home screen',
};

export const fieldCopy = (lang: Lang) => (lang === 'en' ? en : mk);
// Next statuses a technician can move to from each status (same rules as wo_transition).
export const NEXT: Record<string, string[]> = { assigned: ['accepted', 'in_progress'], accepted: ['in_progress'], in_progress: ['paused', 'completed'], paused: ['in_progress'] };
