// Import screen copy (mk source, en mirror).
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Увоз од Excel / CSV', lead: 'Внесете структура или уреди од табела. Датотеката се чита во вашиот прелистувач; ништо не се зачувува пред потврда. Повторниот увоз на иста датотека не создава дупликати.',
  open: 'Увези од табела',
  kinds: { structure: 'Структура (блокови, инвертори, MPPT, стрингови)', units: 'Уреди со сериски броеви (вклучително FusionSolar)' },
  kindLead: { structure: 'Еден ред = еден стринг (или инвертор). MPPT и стринг може да бидат и само број (1, 2…).', units: 'Еден ред = еден уред. Моделот мора да постои во каталогот. Со позиција, уредот се монтира таму.' },
  template: 'Преземи пример', file: 'Датотека (.xlsx или .csv, до 10 MB)', reading: 'Се чита…', fusion: 'Препознаена е листа на уреди од FusionSolar.',
  detected: 'Препознаено: {kind}', change: 'Промени',
  mapping: 'Колони', mappingLead: 'Проверете која колона одговара на кое поле.', notMapped: '— не постои —',
  fieldNames: { block: 'Блок', inverter: 'Инвертер', inverter_kwp: 'DC kWp на инвертер', mppt: 'MPPT', string: 'Стринг', modules: 'Панели во стринг', serial: 'Сериски број', model: 'Модел', position: 'Позиција (код)', asset_code: 'Инвентарна ознака', purchase_date: 'Набавено', commissioned_on: 'Пуштено во работа', warranty_until: 'Гаранција до', device_name: 'Назив на уред (FusionSolar)' } as Record<string, string>,
  moduleModel: 'Модел на панел за новите стрингови',
  preview: 'Преглед', valid: '{n} исправни', invalid: '{n} со грешка (нема да се увезат)', row: 'Ред', problems: 'Проблем',
  run: 'Увези {n} реда', running: 'Се увезува… {done} / {total}', doneTitle: 'Увозот е завршен', doneStructure: 'Создадени позиции: {created}, изменети: {updated}.', doneUnits: 'Нови уреди: {created}, веќе постоечки: {existing}, монтирани: {installed}.',
  back: 'Назад кон централата', again: 'Увези друга датотека',
  errors: {
    inverter_required: 'нема инвертер', code: 'неважечки код', number: 'број не е важечки', modules: 'панели: цел број 1–200', dup_file: 'двоен ред во датотеката',
    serial_required: 'нема сериски број', serial: 'сериски број е предолг', model_required: 'нема модел', model_unknown: 'моделот го нема во каталогот', model_ambiguous: 'моделот е двосмислен – внесете и производител', date: 'датум не е важечки',
    kind: 'кодот веќе постои како друг вид позиција', position: 'позицијата не постои во централата', inverter: 'нема инвертер', forbidden: 'само сопственикот може да увезува', duplicate: 'дупликат', generic: 'грешка при зачувување',
    xls_legacy: 'Стариот формат .xls не е поддржан – зачувајте како .xlsx или .csv.', not_xlsx: 'Датотеката не е важечка .xlsx.', file_too_large: 'Датотеката е преголема.', too_many_rows: 'Повеќе од 20 000 редови.', empty: 'Датотеката е празна.',
  } as Record<string, string>,
  failedAt: 'Застана на ред {row}: {msg}. Претходните делови се зачувани; поправете и увезете повторно – веќе внесеното нема да се дуплира.',
};
export type ImportCopy = typeof mk;

const en: ImportCopy = {
  title: 'Import from Excel / CSV', lead: 'Bring in structure or units from a spreadsheet. The file is read in your browser; nothing is saved before you confirm. Importing the same file again creates no duplicates.',
  open: 'Import from spreadsheet',
  kinds: { structure: 'Structure (blocks, inverters, MPPTs, strings)', units: 'Units with serial numbers (including FusionSolar)' },
  kindLead: { structure: 'One row = one string (or inverter). MPPT and string may be plain numbers (1, 2…).', units: 'One row = one unit. The model must exist in the catalogue. With a position, the unit is installed there.' },
  template: 'Download example', file: 'File (.xlsx or .csv, up to 10 MB)', reading: 'Reading…', fusion: 'Recognised a FusionSolar device list.',
  detected: 'Detected: {kind}', change: 'Change',
  mapping: 'Columns', mappingLead: 'Check which column belongs to which field.', notMapped: '— not present —',
  fieldNames: { block: 'Block', inverter: 'Inverter', inverter_kwp: 'Inverter DC kWp', mppt: 'MPPT', string: 'String', modules: 'Panels per string', serial: 'Serial number', model: 'Model', position: 'Position (code)', asset_code: 'Asset tag', purchase_date: 'Purchased', commissioned_on: 'Commissioned', warranty_until: 'Warranty until', device_name: 'Device name (FusionSolar)' },
  moduleModel: 'Panel model for new strings',
  preview: 'Preview', valid: '{n} valid', invalid: '{n} with errors (will be skipped)', row: 'Row', problems: 'Problem',
  run: 'Import {n} rows', running: 'Importing… {done} / {total}', doneTitle: 'Import finished', doneStructure: 'Positions created: {created}, updated: {updated}.', doneUnits: 'New units: {created}, already present: {existing}, installed: {installed}.',
  back: 'Back to the plant', again: 'Import another file',
  errors: {
    inverter_required: 'no inverter', code: 'invalid code', number: 'invalid number', modules: 'panels: whole number 1–200', dup_file: 'duplicate row in the file',
    serial_required: 'no serial number', serial: 'serial number too long', model_required: 'no model', model_unknown: 'model not in the catalogue', model_ambiguous: 'model is ambiguous – add the manufacturer', date: 'invalid date',
    kind: 'code already used by another kind of position', position: 'position not found in this plant', inverter: 'no inverter', forbidden: 'only the owner can import', duplicate: 'duplicate', generic: 'error while saving',
    xls_legacy: 'The old .xls format is not supported – save as .xlsx or .csv.', not_xlsx: 'Not a valid .xlsx file.', file_too_large: 'The file is too large.', too_many_rows: 'More than 20,000 rows.', empty: 'The file is empty.',
  },
  failedAt: 'Stopped at row {row}: {msg}. Earlier chunks are saved; fix the file and import again – nothing already saved will be duplicated.',
};

export const importCopy = (lang: Lang): ImportCopy => (lang === 'en' ? en : mk);
