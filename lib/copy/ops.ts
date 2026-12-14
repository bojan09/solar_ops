// Faults, work orders, my work and settings copy. Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  faults: 'Дефекти', faultsLead: 'Пријавени проблеми на централите. Сопственикот ги проценува и од нив прави работни налози.',
  orders: 'Работни налози', ordersLead: 'Кој што поправа, до кога, и колку чини застојот.',
  myWork: 'Моја работа', myWorkLead: 'Налозите доделени на вас. Започнете, паузирајте и завршете од тука.', more: 'Повеќе', settings: 'Поставки',
  report: 'Пријави дефект', newOrder: 'Нов налог', createOrder: 'Направи налог', save: 'Зачувај', saving: 'Се зачувува…', cancel: 'Откажи', send: 'Испрати',
  fields: { plant: 'Централа', position: 'Позиција (код)', positionHint: 'На пр. SK01-A-INV03. Празно = цела централа.', title: 'Наслов', description: 'Опис', severity: 'Тежина', type: 'Вид на налог', priority: 'Приоритет', assignee: 'Извршител', due: 'Рок', note: 'Белешка', reportedBy: 'Пријавил', reported: 'Пријавено', faults: 'Поврзани дефекти', loss: 'Проценета загуба', number: 'Број' },
  severities: { minor: 'Мал', major: 'Значаен', critical: 'Критичен' } as Record<string, string>,
  faultStatuses: { new: 'Нов', triaged: 'Проценет', wo_created: 'Има налог', resolved: 'Решен', dismissed: 'Отфрлен' } as Record<string, string>,
  priorities: { low: 'Низок', medium: 'Среден', high: 'Висок', critical: 'Критичен' } as Record<string, string>,
  types: { corrective: 'Корективен', preventive: 'Превентивен', inspection_followup: 'По инспекција', warranty: 'Гаранција' } as Record<string, string>,
  statuses: { open: 'Отворен', assigned: 'Доделен', accepted: 'Прифатен', in_progress: 'Во тек', paused: 'Паузиран', completed: 'Завршен', closed: 'Затворен', cancelled: 'Откажан' } as Record<string, string>,
  actions: { accepted: 'Прифати', in_progress: 'Започни', paused: 'Паузирај', completed: 'Заврши', closed: 'Затвори (проверено)', cancelled: 'Откажи налог', reopen: 'Врати во работа', triage: 'Означи како проценет', dismiss: 'Отфрли', toOrder: 'Направи налог' } as Record<string, string>,
  completionHint: 'Најмалку 10 зборови што е сработено', dismissHint: 'Зошто се отфрла?',
  filters: { active: 'Активни', mine: 'Мои', done: 'Завршени', all: 'Сите', open: 'Отворени' },
  unassigned: 'Недоделен', noOrders: 'Нема налози.', noFaults: 'Нема дефекти.', noFaultsLead: 'Кога некој ќе пријави проблем, ќе се појави тука.', noMyWork: 'Немате доделени налози. Одлично!',
  overdue: 'Задоцнет', dueIn: 'рок {date}', plantWide: 'Цела централа',
  offlineAt: 'на телефон:', offlineHint: 'Направено без интернет; испратено подоцна.',
  timeline: 'Историја', comment: 'Коментар', commentPh: 'Напишете белешка за налогот…', events: { created: 'Отворен', assigned: 'Доделен', status: 'Статус', comment: 'Коментар' } as Record<string, string>,
  lossLine: '≈ {kwh} kWh / {mkd} ден. за 3 дена застој ({kwp} kWp)', lossLineKwh: '≈ {kwh} kWh за 3 дена застој ({kwp} kWp)', suggested: 'Предлог според загубата: {p}',
  assign: 'Додели', assignTitle: 'Доделување и рок',
  settingsLead: 'Цената на енергијата и праговите за приоритет се користат за проценка на загубата и предлог-приоритетот на нов налог.',
  tariff: 'Цена на енергијата (ден./MWh)', thresholds: 'Прагови за приоритет (ден. загуба за 3 дена)', thMedium: 'Среден од', thHigh: 'Висок од', thCritical: 'Критичен од',
  done: { reported: 'Дефектот е пријавен.', created: 'Налогот е направен.', updated: 'Зачувано.', commented: 'Коментарот е додаден.' } as Record<string, string>,
  err: {
    forbidden: 'Немате дозвола за ова.', transition: 'Оваа промена на статус не е дозволена.', completion_note: 'Напишете најмалку 10 зборови што е сработено.', assignee: 'Извршителот мора да е активен сопственик или техничар.',
    fault_state: 'Дефектот веќе има налог или е затворен.', not_found: 'Не е пронајдено.', position: 'Позиција со тој код не постои во централата.', title: 'Внесете наслов (3–160 знаци).', tariff: 'Внесете важечка цена.', generic: 'Не успеа. Обидете се повторно.',
  } as Record<string, string>,
};
export type OpsCopy = typeof mk;

const en: OpsCopy = {
  faults: 'Faults', faultsLead: 'Problems reported at the plants. The owner reviews them and turns them into work orders.',
  orders: 'Work orders', ordersLead: 'Who fixes what, by when, and what the downtime costs.',
  myWork: 'My work', myWorkLead: 'Work orders assigned to you. Start, pause and complete them from here.', more: 'More', settings: 'Settings',
  report: 'Report a fault', newOrder: 'New work order', createOrder: 'Create work order', save: 'Save', saving: 'Saving…', cancel: 'Cancel', send: 'Send',
  fields: { plant: 'Plant', position: 'Position (code)', positionHint: 'E.g. SK01-A-INV03. Empty = the whole plant.', title: 'Title', description: 'Description', severity: 'Severity', type: 'Type', priority: 'Priority', assignee: 'Assignee', due: 'Due', note: 'Note', reportedBy: 'Reported by', reported: 'Reported', faults: 'Linked faults', loss: 'Estimated loss', number: 'Number' },
  severities: { minor: 'Minor', major: 'Major', critical: 'Critical' },
  faultStatuses: { new: 'New', triaged: 'Triaged', wo_created: 'Has work order', resolved: 'Resolved', dismissed: 'Dismissed' },
  priorities: { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' },
  types: { corrective: 'Corrective', preventive: 'Preventive', inspection_followup: 'Inspection follow-up', warranty: 'Warranty' },
  statuses: { open: 'Open', assigned: 'Assigned', accepted: 'Accepted', in_progress: 'In progress', paused: 'Paused', completed: 'Completed', closed: 'Closed', cancelled: 'Cancelled' },
  actions: { accepted: 'Accept', in_progress: 'Start', paused: 'Pause', completed: 'Complete', closed: 'Close (verified)', cancelled: 'Cancel work order', reopen: 'Back to work', triage: 'Mark as triaged', dismiss: 'Dismiss', toOrder: 'Create work order' },
  completionHint: 'At least 10 words on what was done', dismissHint: 'Why is it dismissed?',
  filters: { active: 'Active', mine: 'Mine', done: 'Done', all: 'All', open: 'Open' },
  unassigned: 'Unassigned', noOrders: 'No work orders.', noFaults: 'No faults.', noFaultsLead: 'When someone reports a problem, it shows up here.', noMyWork: 'Nothing assigned to you. Nice!',
  overdue: 'Overdue', dueIn: 'due {date}', plantWide: 'Whole plant',
  offlineAt: 'on phone:', offlineHint: 'Done offline; sent later.',
  timeline: 'History', comment: 'Comment', commentPh: 'Write a note on this work order…', events: { created: 'Opened', assigned: 'Assigned', status: 'Status', comment: 'Comment' },
  lossLine: '≈ {kwh} kWh / {mkd} MKD for a 3-day stop ({kwp} kWp)', lossLineKwh: '≈ {kwh} kWh for a 3-day stop ({kwp} kWp)', suggested: 'Suggested from the loss: {p}',
  assign: 'Assign', assignTitle: 'Assignment and due date',
  settingsLead: 'The energy price and priority thresholds are used for the loss estimate and the suggested priority of new work orders.',
  tariff: 'Energy price (MKD/MWh)', thresholds: 'Priority thresholds (MKD lost over 3 days)', thMedium: 'Medium from', thHigh: 'High from', thCritical: 'Critical from',
  done: { reported: 'Fault reported.', created: 'Work order created.', updated: 'Saved.', commented: 'Comment added.' },
  err: {
    forbidden: 'You are not allowed to do this.', transition: 'This status change is not allowed.', completion_note: 'Write at least 10 words on what was done.', assignee: 'The assignee must be an active owner or technician.',
    fault_state: 'The fault already has a work order or is closed.', not_found: 'Not found.', position: 'No position with that code in this plant.', title: 'Enter a title (3–160 characters).', tariff: 'Enter a valid price.', generic: 'That did not work. Please try again.',
  },
};

export const opsCopy = (lang: Lang): OpsCopy => (lang === 'en' ? en : mk);
export const PRIORITY_TONE: Record<string, string> = { low: 'bg-surface-2 text-ink-2', medium: 'bg-brand-soft text-brand-ink', high: 'bg-warn-soft text-warn', critical: 'bg-danger-soft text-danger' };
export const WO_TONE: Record<string, string> = { open: 'bg-surface-2 text-ink-2', assigned: 'bg-brand-soft text-brand-ink', accepted: 'bg-brand-soft text-brand-ink', in_progress: 'bg-warn-soft text-warn', paused: 'bg-surface-2 text-ink-2', completed: 'bg-ok-soft text-ok', closed: 'bg-ok-soft text-ok', cancelled: 'bg-surface-2 text-ink-3' };
export const FAULT_TONE: Record<string, string> = { new: 'bg-danger-soft text-danger', triaged: 'bg-warn-soft text-warn', wo_created: 'bg-brand-soft text-brand-ink', resolved: 'bg-ok-soft text-ok', dismissed: 'bg-surface-2 text-ink-3' };
export const SEVERITY_TONE: Record<string, string> = { minor: 'bg-surface-2 text-ink-2', major: 'bg-warn-soft text-warn', critical: 'bg-danger-soft text-danger' };
