// Production, lost energy, deadlines and the owner dashboard. Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Производство', lead: 'Дневното производство на секоја централа наспроти очекуваното за месецот, и проценетата загуба од застои.',
  periods: { month: 'Овој месец', last30: 'Последни 30 дена', prev: 'Минат месец', year: 'Оваа година' } as Record<string, string>,
  plant: 'Централа', kwp: 'kWp', actual: 'Произведено', expected: 'Очекувано', ratio: 'Однос', days: 'Денови со податок', coverage: 'покриеност', noData: 'Нема податок',
  ratioHint: 'Однос = произведено ÷ очекувано за деновите со податок. Очекуваното е kWp × месечен принос од Поставки.',
  noKwp: 'Нема kWp – внесете моќност на централата или структура.', table: 'Табела', day: 'Ден',
  import: 'Увези производство', addDay: 'Внеси ден', save: 'Зачувај', saving: 'Се зачувува…', kwh: 'kWh', remove: 'Избриши',
  chartTitle: 'Дневно производство за {plant}, {period}',
  empty: 'Сè уште нема податоци за производство.', emptyLead: 'Увезете дневен извештај од мониторинг-порталот (FusionSolar: Plant report → Daily; SMA: енергија по ден) или внесете ден рачно.',
  noPlants: 'Прво додадете централа.',
  importTitle: 'Увоз на производство', importLead: 'Дневен извештај од порталот како .xlsx или .csv. Ист ден увезен повторно ја заменува старата вредност.',
  file: 'Фајл (.xlsx или .csv)', reading: 'Се чита фајлот…', mapping: 'Колони', dayCol: 'Датум', kwhCol: 'Производство', unit: 'Единица', notMapped: '— нема —',
  preview: 'Преглед', rowsOk: '{n} дена', rowsBad: '{n} се прескокнуваат', run: 'Увези {n} дена', running: '{done} од {total}…',
  doneTitle: 'Увозот заврши', doneLine: 'Нови денови: {created} · заменети: {updated}', toList: 'Кон производството', again: 'Увези уште еден',
  loss: 'Проценета загуба', lossLead: 'Од критични дефекти (застој) во избраниот период, по дневна светлина. Проценка, не мерење.', lossHours: '{h} ч застој', lossNone: 'Нема критични застои во периодот.',
  yieldTitle: 'Очекуван принос (kWh/kWp на ден)', yieldLead: 'Просечно дневно производство по kWp за секој месец. Почетните вредности се за Северна Македонија; поправете ги според вашите централи.',
  months: ['Јан', 'Фев', 'Мар', 'Апр', 'Мај', 'Јун', 'Јул', 'Авг', 'Сеп', 'Окт', 'Ное', 'Дек'],
  done: { saved: 'Зачувано.', removed: 'Избришано.' } as Record<string, string>,
  err: {
    forbidden: 'Немате дозвола за ова.', not_found: 'Не е пронајдено.', day: 'Датумот не може да се прочита.', future: 'Датум во иднина.', kwh: 'Вредноста не може да се прочита.',
    duplicate: 'Денот се повторува – се зема последниот ред.', too_high: 'Превисоко за оваа централа – проверете ја единицата (Wh / kWh / MWh).', value: 'Неважечка вредност.',
    import_size: 'Премногу редови во еден дел.', no_header: 'Не е пронајден ред со датум и производство.', file_too_large: 'Фајлот е поголем од 10 MB.', not_xlsx: 'Фајлот не може да се прочита. Зачувајте го како .xlsx или .csv.',
    empty: 'Фајлот е празен.', yield_table: 'Внесете 12 вредности од 0 до 12.', failedAt: 'Ред {row}: {msg}', generic: 'Не успеа. Обидете се повторно.',
  } as Record<string, string>,
  // Deadlines
  dlTitle: 'Рокови', dlLead: 'Сè што истекува или доаѓа на ред: осигурувања, договори, дозволи, инспекции и гаранции на опремата.',
  windows: { overdue: 'Поминати', d30: 'Во 30 дена', d90: 'Во 90 дена', later: 'Подоцна' } as Record<string, string>,
  kinds: { insurance: 'Осигурување', grid_contract: 'Договор со оператор', permit: 'Дозвола', licence: 'Лиценца', authority_inspection: 'Инспекција', lease: 'Закуп', service: 'Сервис', other: 'Друго', warranty: 'Гаранција' } as Record<string, string>,
  dlAdd: 'Нов рок', dlKind: 'Вид', dlTitleField: 'Наслов', dlDue: 'Рок', dlPlant: 'Централа', dlAllPlants: 'Сите централи / компанија', dlNotes: 'Белешка',
  dlDone: 'Завршено', dlUndo: 'Врати', dlDelete: 'Избриши', dlDaysLeft: 'уште {n} дена', dlDaysAgo: 'пред {n} дена', dlToday: 'денес',
  dlUnits: '{n} уреди', dlNone: 'Нема рокови.', dlNoneLead: 'Додадете осигурување, договор со операторот, дозволи и инспекции. Гаранциите од опремата се појавуваат сами.',
  dlShowDone: 'Прикажи завршени', dlDoneList: 'Завршени',
  dlErr: { title: 'Внесете наслов (2–160 знаци).', due: 'Внесете датум.', forbidden: 'Немате дозвола за ова.', generic: 'Не успеа. Обидете се повторно.' } as Record<string, string>,
  dlDoneMsg: { created: 'Рокот е додаден.', updated: 'Зачувано.', deleted: 'Рокот е избришан.' } as Record<string, string>,
  // Dashboard
  dash: {
    production: 'Производство овој месец', ofExpected: '{p}% од очекуваното', noProduction: 'Нема податоци за овој месец',
    loss30: 'Загуба од застои (30 дена)', reviewAlarms: 'Аларми за преглед', deadlines30: 'Рокови во 30 дена', overdue: 'поминати: {n}',
    plants: 'Централи', seeAll: 'Сите',
  },
};
export type ProductionCopy = typeof mk;

const en: ProductionCopy = {
  title: 'Production', lead: 'Daily production of each plant against what the month should give, and the estimated loss from stops.',
  periods: { month: 'This month', last30: 'Last 30 days', prev: 'Last month', year: 'This year' },
  plant: 'Plant', kwp: 'kWp', actual: 'Produced', expected: 'Expected', ratio: 'Ratio', days: 'Days with data', coverage: 'coverage', noData: 'No data',
  ratioHint: 'Ratio = produced ÷ expected on the days with data. Expected is kWp × the monthly yield in Settings.',
  noKwp: 'No kWp – enter the plant capacity or its structure.', table: 'Table', day: 'Day',
  import: 'Import production', addDay: 'Enter a day', save: 'Save', saving: 'Saving…', kwh: 'kWh', remove: 'Delete',
  chartTitle: 'Daily production for {plant}, {period}',
  empty: 'No production data yet.', emptyLead: 'Import a daily report from the monitoring portal (FusionSolar: Plant report → Daily; SMA: energy per day) or enter a day by hand.',
  noPlants: 'Add a plant first.',
  importTitle: 'Import production', importLead: 'A daily report from the portal as .xlsx or .csv. A day imported again replaces the old value.',
  file: 'File (.xlsx or .csv)', reading: 'Reading the file…', mapping: 'Columns', dayCol: 'Date', kwhCol: 'Production', unit: 'Unit', notMapped: '— none —',
  preview: 'Preview', rowsOk: '{n} days', rowsBad: '{n} skipped', run: 'Import {n} days', running: '{done} of {total}…',
  doneTitle: 'Import finished', doneLine: 'New days: {created} · replaced: {updated}', toList: 'Go to production', again: 'Import another',
  loss: 'Estimated loss', lossLead: 'From critical faults (stops) in the period, weighted by daylight. An estimate, not a measurement.', lossHours: '{h} h stopped', lossNone: 'No critical stops in the period.',
  yieldTitle: 'Expected yield (kWh/kWp per day)', yieldLead: 'Average daily production per kWp for each month. The starting values are for North Macedonia; adjust them to your plants.',
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  done: { saved: 'Saved.', removed: 'Deleted.' },
  err: {
    forbidden: 'You do not have permission for this.', not_found: 'Not found.', day: 'The date cannot be read.', future: 'Date in the future.', kwh: 'The value cannot be read.',
    duplicate: 'The day repeats – the last row is used.', too_high: 'Too high for this plant – check the unit (Wh / kWh / MWh).', value: 'Invalid value.',
    import_size: 'Too many rows in one part.', no_header: 'No row with a date and production was found.', file_too_large: 'The file is larger than 10 MB.', not_xlsx: 'The file cannot be read. Save it as .xlsx or .csv.',
    empty: 'The file is empty.', yield_table: 'Enter 12 values from 0 to 12.', failedAt: 'Row {row}: {msg}', generic: 'That did not work. Try again.',
  },
  dlTitle: 'Deadlines', dlLead: 'Everything that expires or falls due: insurance, contracts, permits, inspections and equipment warranties.',
  windows: { overdue: 'Overdue', d30: 'Within 30 days', d90: 'Within 90 days', later: 'Later' },
  kinds: { insurance: 'Insurance', grid_contract: 'Grid contract', permit: 'Permit', licence: 'Licence', authority_inspection: 'Inspection', lease: 'Lease', service: 'Service', other: 'Other', warranty: 'Warranty' },
  dlAdd: 'New deadline', dlKind: 'Kind', dlTitleField: 'Title', dlDue: 'Due', dlPlant: 'Plant', dlAllPlants: 'All plants / company', dlNotes: 'Note',
  dlDone: 'Done', dlUndo: 'Undo', dlDelete: 'Delete', dlDaysLeft: '{n} days left', dlDaysAgo: '{n} days ago', dlToday: 'today',
  dlUnits: '{n} units', dlNone: 'No deadlines.', dlNoneLead: 'Add insurance, the grid contract, permits and inspections. Warranties from the equipment appear on their own.',
  dlShowDone: 'Show done', dlDoneList: 'Done',
  dlErr: { title: 'Enter a title (2–160 characters).', due: 'Enter a date.', forbidden: 'You do not have permission for this.', generic: 'That did not work. Try again.' },
  dlDoneMsg: { created: 'Deadline added.', updated: 'Saved.', deleted: 'Deadline deleted.' },
  dash: {
    production: 'Production this month', ofExpected: '{p}% of expected', noProduction: 'No data for this month',
    loss30: 'Loss from stops (30 days)', reviewAlarms: 'Alarms to review', deadlines30: 'Deadlines in 30 days', overdue: 'overdue: {n}',
    plants: 'Plants', seeAll: 'All',
  },
};

export const productionCopy = (lang: Lang) => (lang === 'en' ? en : mk);
export const DEADLINE_KINDS = ['insurance', 'grid_contract', 'permit', 'licence', 'authority_inspection', 'lease', 'service', 'other'] as const;
