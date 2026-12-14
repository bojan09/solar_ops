// Company overview (dashboard). Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  newOrder: 'Нов налог',
  setup: 'Поставување', setupOf: '{n} од {total}', next: 'Следно',
  attention: 'Треба внимание', allClear: 'Сè е во ред', allClearLead: 'Нема задоцнети налози, критични дефекти ни аларми за преглед.',
  att: {
    overdue: 'Задоцнети налози', critical: 'Критични дефекти', alarms: 'Аларми за преглед', deadlinesOverdue: 'Поминати рокови',
    toCheck: 'Завршени налози за проверка', pending: 'Чекаат одобрување во тимот',
  } as Record<string, string>,
  kpi: {
    production: 'Производство овој месец', productionCtx: '{p}% од очекуваното', productionNone: 'Нема внесено производство',
    loss: 'Загуба од застои', lossCtx: '≈ {mkd} ден. · последни 30 дена', lossCtxKwh: 'Последни 30 дена', lossNone: 'Нема застои во последните 30 дена',
    orders: 'Активни налози', ordersNone: 'Нема активни налози',
    faults: 'Отворени дефекти', faultsNone: 'Нема отворени дефекти',
    mine: 'Мои налози', mineOverdue: 'Мои задоцнети',
  },
  stages: { waiting: 'Чекаат', working: 'Во тек', check: 'За проверка' } as Record<string, string>,
  sev: { critical: 'Критични', major: 'Значајни', minor: 'Мали' } as Record<string, string>,
  chart: 'Производство, последни 30 дена', chartSub: 'Сите централи заедно · очекувано за централите што пријавуваат',
  chartEmpty: 'Сè уште нема податоци за производство.', importProd: 'Увези производство',
  plants: 'Централи', plantsSub: 'Овој месец, % од очекуваното', plantNoData: 'нема податоци', plantFaults: '{n} отв.', allPlants: 'Сите централи',
  noPlants: 'Додадете ја првата централа за да ги видите производството и состојбата.', addPlant: 'Додај централа',
  orders: 'Активни налози', allOrders: 'Сите налози', deadlines: 'Наредни рокови', allDeadlines: 'Сите рокови', noDeadlines: 'Нема рокови во наредните 90 дена.',
  overdueTag: 'поминат', inDays: 'за {n} дена', today: 'денес', warranty: 'Гаранција: {model} ({n} уреди)',
  status: { ok: 'Во ред', fault: 'Има дефект', critical: 'Критичен дефект' } as Record<string, string>,
  plantStatus: 'Состојба', nextDeadline: 'Следен рок', noNextDeadline: 'Нема рокови во 90 дена', openFaults: 'Отворени дефекти', allFaults: 'Сите дефекти',
};
export type DashCopy = typeof mk;

const en: DashCopy = {
  newOrder: 'New work order',
  setup: 'Setup', setupOf: '{n} of {total}', next: 'Next',
  attention: 'Needs attention', allClear: 'All clear', allClearLead: 'No overdue work orders, critical faults or alarms to review.',
  att: {
    overdue: 'Overdue work orders', critical: 'Critical faults', alarms: 'Alarms to review', deadlinesOverdue: 'Missed deadlines',
    toCheck: 'Completed work orders to check', pending: 'Waiting for approval in the team',
  },
  kpi: {
    production: 'Production this month', productionCtx: '{p}% of expected', productionNone: 'No production entered',
    loss: 'Loss from stops', lossCtx: '≈ {mkd} MKD · last 30 days', lossCtxKwh: 'Last 30 days', lossNone: 'No stops in the last 30 days',
    orders: 'Active work orders', ordersNone: 'No active work orders',
    faults: 'Open faults', faultsNone: 'No open faults',
    mine: 'My work orders', mineOverdue: 'My overdue',
  },
  stages: { waiting: 'Waiting', working: 'In progress', check: 'To check' },
  sev: { critical: 'Critical', major: 'Major', minor: 'Minor' },
  chart: 'Production, last 30 days', chartSub: 'All plants together · expected for the plants that report',
  chartEmpty: 'No production data yet.', importProd: 'Import production',
  plants: 'Plants', plantsSub: 'This month, % of expected', plantNoData: 'no data', plantFaults: '{n} open', allPlants: 'All plants',
  noPlants: 'Add your first plant to see production and status.', addPlant: 'Add a plant',
  orders: 'Active work orders', allOrders: 'All work orders', deadlines: 'Upcoming deadlines', allDeadlines: 'All deadlines', noDeadlines: 'No deadlines in the next 90 days.',
  overdueTag: 'overdue', inDays: 'in {n} days', today: 'today', warranty: 'Warranty: {model} ({n} units)',
  status: { ok: 'OK', fault: 'Has a fault', critical: 'Critical fault' },
  plantStatus: 'Status', nextDeadline: 'Next deadline', noNextDeadline: 'No deadlines in 90 days', openFaults: 'Open faults', allFaults: 'All faults',
};
export const dashCopy = (lang: Lang) => (lang === 'en' ? en : mk);
