// Alarms copy (import from monitoring portals, review). Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Аларми', lead: 'Аларми од инвертерите увезени од мониторинг-порталот. Критичните и значајните аларми на познат уред веднаш стануваат дефекти; останатите чекаат преглед.',
  import: 'Увези аларми', importTitle: 'Увоз на аларми', importLead: 'Извезете ја листата на аларми од FusionSolar (Alarms → Export) или SMA Sunny Portal (Events → Export) како .xlsx или .csv и прикачете ја тука.',
  unverified: 'Колоните се препознаваат автоматски (FusionSolar, SMA и други портали, на повеќе јазици), но проверете го прегледот пред увоз. Ако поправите колона, овој прелистувач ја памети поправката за следниот фајл од истиот портал.',
  plant: 'Централа', file: 'Фајл (.xlsx или .csv)', reading: 'Се чита фајлот…', mapping: 'Колони', mappingLead: 'Проверете кој столб од фајлот одговара на секое поле.', notMapped: '— нема —',
  preview: 'Преглед', rowsFound: '{n} редови', rowsBad: '{n} со грешка', run: 'Увези {n} аларми', running: '{done} од {total}…',
  doneTitle: 'Увозот заврши', doneLine: 'Нови: {created} · дефекти: {faults} · поврзани со постоечки дефект: {linked} · за преглед: {review} · исчистени: {cleared} · дупликати: {duplicates}',
  unmatchedLine: '{n} аларми се од уред што не е пронајден во централата – поврзете ги рачно.', toList: 'Кон алармите', again: 'Увези уште еден',
  fields: { occurred_at: 'Настанат', cleared_at: 'Исчистен', serial: 'Сериски број', device: 'Уред', code: 'Код', name: 'Аларм', severity: 'Тежина' } as Record<string, string>,
  sources: { fusionsolar: 'FusionSolar', sma: 'SMA Sunny Portal', file: 'Фајл' } as Record<string, string>,
  severities: { critical: 'Критичен', major: 'Значаен', minor: 'Мал', warning: 'Предупредување' } as Record<string, string>,
  views: { review: 'За преглед', active: 'Активни', cleared: 'Исчистени', all: 'Сите' } as Record<string, string>,
  allSeverities: 'Сите тежини', allPlants: 'Сите централи',
  activeNow: 'Активен', statusReview: 'За преглед', statusUnmatched: 'Непознат уред', statusDismissed: 'Отфрлен',
  toFault: 'Направи дефект', dismiss: 'Отфрли', dismissReason: 'Причина', assign: 'Поврзи со уред', choose: 'Изберете…',
  none: 'Сè уште нема аларми.', noneLead: 'Увезете извоз од мониторинг-порталот. Дупликатите се прескокнуваат, па истиот фајл може да се увезе повеќе пати.', noneHere: 'Нема аларми во овој приказ.',
  page: 'Страна {p} од {n}', prev: 'Претходна', next: 'Следна',
  autoTitle: 'Аларми → дефекти', autoLead: 'Кои тежини на аларм автоматски стануваат дефект при увоз (само за познат уред).',
  done: { fault: 'Дефектот е направен.', dismissed: 'Алармот е отфрлен.', assigned: 'Алармот е поврзан со уредот.', saved: 'Зачувано.' } as Record<string, string>,
  err: {
    forbidden: 'Немате дозвола за ова.', transition: 'Алармот е веќе прегледан.', alarm_unmatched: 'Прво поврзете го алармот со уред.', reason_required: 'Внесете причина.',
    not_found: 'Не е пронајдено.', time: 'Времето не може да се прочита.', clearedTime: 'Времето на исчистување не може да се прочита (ќе се занемари).', name: 'Нема назив или код на аларм.',
    import_size: 'Премногу редови во еден дел.', no_header: 'Не е пронајден ред со заглавија (време и назив на аларм).', file_too_large: 'Фајлот е поголем од 10 MB.',
    not_xlsx: 'Фајлот не може да се прочита. Зачувајте го како .xlsx или .csv.', empty: 'Фајлот е празен.', nothing: 'Нема редови за увоз.', failedAt: 'Ред {row}: {msg}', generic: 'Не успеа. Обидете се повторно.',
  } as Record<string, string>,
};
export type AlarmsCopy = typeof mk;

const en: AlarmsCopy = {
  title: 'Alarms', lead: 'Inverter alarms imported from the monitoring portal. Critical and major alarms on a known device become faults at once; the rest wait for review.',
  import: 'Import alarms', importTitle: 'Import alarms', importLead: 'Export the alarm list from FusionSolar (Alarms → Export) or SMA Sunny Portal (Events → Export) as .xlsx or .csv and upload it here.',
  unverified: 'Columns are recognised automatically (FusionSolar, SMA and other portals, in several languages), but check the preview before importing. If you correct a column, this browser remembers it for the next file from the same portal.',
  plant: 'Plant', file: 'File (.xlsx or .csv)', reading: 'Reading the file…', mapping: 'Columns', mappingLead: 'Check which column of the file matches each field.', notMapped: '— none —',
  preview: 'Preview', rowsFound: '{n} rows', rowsBad: '{n} with errors', run: 'Import {n} alarms', running: '{done} of {total}…',
  doneTitle: 'Import finished', doneLine: 'New: {created} · faults: {faults} · joined an open fault: {linked} · to review: {review} · cleared: {cleared} · duplicates: {duplicates}',
  unmatchedLine: '{n} alarms come from a device not found in the plant – link them by hand.', toList: 'Go to alarms', again: 'Import another',
  fields: { occurred_at: 'Occurred', cleared_at: 'Cleared', serial: 'Serial number', device: 'Device', code: 'Code', name: 'Alarm', severity: 'Severity' },
  sources: { fusionsolar: 'FusionSolar', sma: 'SMA Sunny Portal', file: 'File' },
  severities: { critical: 'Critical', major: 'Major', minor: 'Minor', warning: 'Warning' },
  views: { review: 'To review', active: 'Active', cleared: 'Cleared', all: 'All' },
  allSeverities: 'All severities', allPlants: 'All plants',
  activeNow: 'Active', statusReview: 'To review', statusUnmatched: 'Unknown device', statusDismissed: 'Dismissed',
  toFault: 'Make a fault', dismiss: 'Dismiss', dismissReason: 'Reason', assign: 'Link to device', choose: 'Choose…',
  none: 'No alarms yet.', noneLead: 'Import an export from the monitoring portal. Duplicates are skipped, so the same file can be imported again.', noneHere: 'No alarms in this view.',
  page: 'Page {p} of {n}', prev: 'Previous', next: 'Next',
  autoTitle: 'Alarms → faults', autoLead: 'Which alarm severities become a fault on import (known devices only).',
  done: { fault: 'Fault created.', dismissed: 'Alarm dismissed.', assigned: 'Alarm linked to the device.', saved: 'Saved.' },
  err: {
    forbidden: 'You do not have permission for this.', transition: 'This alarm has already been reviewed.', alarm_unmatched: 'Link the alarm to a device first.', reason_required: 'Enter a reason.',
    not_found: 'Not found.', time: 'The time cannot be read.', clearedTime: 'The cleared time cannot be read (it will be ignored).', name: 'No alarm name or code.',
    import_size: 'Too many rows in one part.', no_header: 'No header row found (time and alarm name).', file_too_large: 'The file is larger than 10 MB.',
    not_xlsx: 'The file cannot be read. Save it as .xlsx or .csv.', empty: 'The file is empty.', nothing: 'No rows to import.', failedAt: 'Row {row}: {msg}', generic: 'That did not work. Try again.',
  },
};

export const alarmsCopy = (lang: Lang) => (lang === 'en' ? en : mk);
export const ALARM_TONE: Record<string, string> = { critical: 'bg-danger-soft text-danger', major: 'bg-warn-soft text-warn', minor: 'bg-brand-soft text-brand-ink', warning: 'bg-surface-2 text-ink-2' };
