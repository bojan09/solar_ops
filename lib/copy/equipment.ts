// Structure, catalogue and equipment copy. Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  kinds: { block: 'Блок', inverter: 'Инвертор', mppt: 'MPPT', string: 'Стринг', module: 'Панел', device: 'Уред' } as Record<string, string>,
  kindsPlural: { block: 'Блокови', inverter: 'Инвертори', mppt: 'MPPT', string: 'Стрингови', module: 'Панели', device: 'Уреди' } as Record<string, string>,
  conditions: { ok: 'Исправен', degraded: 'Намалена работа', faulty: 'Неисправен', offline: 'Не се јавува' } as Record<string, string>,
  lifecycles: { registered: 'На залиха', installed: 'Монтиран', removed: 'Демонтиран', rma: 'На поправка / RMA', scrapped: 'Отпишан', retired: 'Повлечен' } as Record<string, string>,
  reasons: { initial: 'Монтажа', replacement: 'Замена', transfer: 'Преместување' } as Record<string, string>,
  endReasons: { removed: 'Демонтиран', replaced: 'Заменет', rma: 'На поправка', scrapped: 'Отпишан' } as Record<string, string>,
  dispositions: { removed: 'На залиха (резерва)', rma: 'На поправка / RMA', scrapped: 'Отпиши' } as Record<string, string>,
  // Structure on the plant page
  structure: 'Структура и опрема', structureLead: 'Блокови, инвертори, стрингови и уреди. Опремата се монтира во позиции, а историјата останува.',
  totals: { inverters: 'Инвертори', strings: 'Стрингови', modules: 'Панели', dc: 'DC од структурата', ac: 'AC од монтирани инвертори', installed: 'Монтирани уреди', empty: 'Празни инвертори' },
  emptyStructure: 'Централата сè уште нема структура.', emptyStructureViewer: 'Сопственикот сè уште нема внесено структура.',
  generate: 'Создај структура', generateLead: 'Внесете ја поделбата еднаш – позициите и кодовите се создаваат автоматски. Подоцна може да се додава и менува.',
  gen: { blocks: 'Блокови', blocksHint: '0 = без блокови', inverters: 'Инвертори по блок', mppts: 'MPPT по инвертор', mpptsHint: '0 = без MPPT', strings: 'Стрингови по MPPT', modules: 'Панели по стринг', moduleModel: 'Модел на панел', moduleModelHint: 'За пресметка на kWp.', inverterKwp: 'DC kWp по инвертор', inverterKwpHint: 'Само ако нема модел на панел.', preview: 'Ќе се создадат {n} позиции.', none: '— без модел —', run: 'Создај', running: 'Се создава…' },
  add: 'Додај', addBlock: 'Додај блок', addInverter: 'Додај инвертор', addDevice: 'Додај уред', addString: 'Додај стринг', addMppt: 'Додај MPPT',
  fields: { code: 'Код', name: 'Назив', parent: 'Под', type: 'Вид', dcKwp: 'DC kWp (план)', moduleCount: 'Панели во стринг', designModel: 'Модел на панел', notes: 'Белешки', serial: 'Сериски број', assetCode: 'Инвентарна ознака', model: 'Модел', manufacturer: 'Производител', condition: 'Состојба', lifecycle: 'Каде е', purchaseDate: 'Набавено', commissioned: 'Пуштено во работа', warrantyUntil: 'Гаранција до', warrantyYears: 'Гаранција (години)', category: 'Категорија' },
  root: 'Директно под централата', emptySlot: 'Празно', noUnit: 'Нема монтиран уред.', strings: '{n} стринга', modules: '{n} панели', mppts: '{n} MPPT',
  // Position page
  position: 'Позиција', path: 'Патека', children: 'Под оваа позиција', current: 'Монтирано сега', history: 'Историја',
  install: 'Монтирај', installTitle: 'Монтирај уред', installExisting: 'Уред од залиха', installNew: 'Нов уред', chooseUnit: 'Изберете уред', noSpares: 'Нема слободни уреди од овој вид.', at: 'Датум и време',
  replaceNote: 'Сегашниот уред ќе се демонтира. Каде оди?', remove: 'Демонтирај', removeTitle: 'Демонтирај уред', where: 'Каде оди уредот',
  decommission: 'Повлечи ја позицијата', decommissioned: 'Повлечена', editPosition: 'Уреди позиција', save: 'Зачувај', saving: 'Се зачувува…', cancel: 'Откажи', deletePosition: 'Избриши позиција', del: 'Избриши', editUnit: 'Уреди уред',
  historyEmpty: 'Нема историја.', from: 'од', to: 'до', now: 'сега',
  // Catalogue
  catalog: 'Каталог', catalogLead: 'Видови опрема и модели. Стандардните видови се заеднички; моделите се на вашата компанија.',
  models: 'Модели', newModel: 'Нов модел', standard: 'Стандарден', own: 'Сопствен', noModels: 'Нема модели од овој вид.', specs: 'Карактеристики', modelCount: '{n} модели',
  // Equipment list / unit
  equipment: 'Опрема', equipmentLead: 'Секој физички уред со сериски број: каде е, во каква состојба, со целата историја.', newUnit: 'Нов уред',
  search: 'Пребарај сериски број или модел', allTypes: 'Сите видови', allStates: 'Сите', noUnits: 'Нема внесени уреди.', noUnitsLead: 'Додајте ги уредите со сериски број – потоа монтирајте ги во позициите на централата.',
  unit: 'Уред', where2: 'Монтиран во', notInstalled: 'Не е монтиран', qr: 'QR код', qrLead: 'Залепете го на уредот. Скенирањето го отвора овој уред.', print: 'Печати', unitSpecs: 'Податоци за овој уред',
  prev: 'Претходна', next: 'Следна', page: 'Страна {n}', count: '{n} уреди',
  needModel: 'Прво додадете модел во каталогот.', goCatalog: 'Отвори каталог',
  saved: 'Зачувано.', created: 'Додадено.', installed: 'Уредот е монтиран.', removedOk: 'Уредот е демонтиран.', generated: 'Создадени се {n} позиции.',
  err: {
    code: 'Кодот: големи букви, бројки, точка, цртичка (до 40 знаци).', duplicate: 'Веќе постои со овој код / сериски број.', parent_kind: 'Оваа позиција не може да биде тука.', type_mismatch: 'Видот на уредот не одговара на позицијата.',
    not_installable: 'Уредот или позицијата не се достапни за монтажа.', structure_size: 'Структурата е преголема (најмногу 20 000 стрингови).', exists: 'Централата веќе има позиции со овие кодови.',
    required: 'Пополнете ги задолжителните полиња.', number: 'Внесете број.', forbidden: 'Само сопственикот може да го прави ова.', inUse: 'Не може да се избрише: има историја или позиции под неа. Повлечете ја.', generic: 'Не успеа. Обидете се повторно.', nothing: 'Нема монтиран уред.', model: 'Изберете модел.',
  } as Record<string, string>,
};
export type EquipmentCopy = typeof mk;

const en: EquipmentCopy = {
  kinds: { block: 'Block', inverter: 'Inverter', mppt: 'MPPT', string: 'String', module: 'Panel', device: 'Device' },
  kindsPlural: { block: 'Blocks', inverter: 'Inverters', mppt: 'MPPTs', string: 'Strings', module: 'Panels', device: 'Devices' },
  conditions: { ok: 'OK', degraded: 'Degraded', faulty: 'Faulty', offline: 'Offline' },
  lifecycles: { registered: 'In stock', installed: 'Installed', removed: 'Removed', rma: 'Repair / RMA', scrapped: 'Scrapped', retired: 'Retired' },
  reasons: { initial: 'Installed', replacement: 'Replacement', transfer: 'Moved' },
  endReasons: { removed: 'Removed', replaced: 'Replaced', rma: 'Sent for repair', scrapped: 'Scrapped' },
  dispositions: { removed: 'To stock (spare)', rma: 'Repair / RMA', scrapped: 'Scrap' },
  structure: 'Structure and equipment', structureLead: 'Blocks, inverters, strings and devices. Equipment is installed into positions, and the history stays.',
  totals: { inverters: 'Inverters', strings: 'Strings', modules: 'Panels', dc: 'DC from structure', ac: 'AC from installed inverters', installed: 'Installed units', empty: 'Empty inverters' },
  emptyStructure: 'This plant has no structure yet.', emptyStructureViewer: 'The owner has not added a structure yet.',
  generate: 'Create structure', generateLead: 'Enter the layout once – positions and codes are created automatically. You can add and change them later.',
  gen: { blocks: 'Blocks', blocksHint: '0 = no blocks', inverters: 'Inverters per block', mppts: 'MPPTs per inverter', mpptsHint: '0 = no MPPTs', strings: 'Strings per MPPT', modules: 'Panels per string', moduleModel: 'Panel model', moduleModelHint: 'Used to work out kWp.', inverterKwp: 'DC kWp per inverter', inverterKwpHint: 'Only if there is no panel model.', preview: '{n} positions will be created.', none: '— no model —', run: 'Create', running: 'Creating…' },
  add: 'Add', addBlock: 'Add block', addInverter: 'Add inverter', addDevice: 'Add device', addString: 'Add string', addMppt: 'Add MPPT',
  fields: { code: 'Code', name: 'Name', parent: 'Under', type: 'Type', dcKwp: 'DC kWp (design)', moduleCount: 'Panels per string', designModel: 'Panel model', notes: 'Notes', serial: 'Serial number', assetCode: 'Asset tag', model: 'Model', manufacturer: 'Manufacturer', condition: 'Condition', lifecycle: 'Where it is', purchaseDate: 'Purchased', commissioned: 'Commissioned', warrantyUntil: 'Warranty until', warrantyYears: 'Warranty (years)', category: 'Category' },
  root: 'Directly under the plant', emptySlot: 'Empty', noUnit: 'Nothing installed.', strings: '{n} strings', modules: '{n} panels', mppts: '{n} MPPTs',
  position: 'Position', path: 'Path', children: 'Under this position', current: 'Installed now', history: 'History',
  install: 'Install', installTitle: 'Install a unit', installExisting: 'Unit from stock', installNew: 'New unit', chooseUnit: 'Choose a unit', noSpares: 'No free units of this type.', at: 'Date and time',
  replaceNote: 'The current unit will be removed. Where does it go?', remove: 'Remove', removeTitle: 'Remove the unit', where: 'Where the unit goes',
  decommission: 'Retire this position', decommissioned: 'Retired', editPosition: 'Edit position', save: 'Save', saving: 'Saving…', cancel: 'Cancel', deletePosition: 'Delete position', del: 'Delete', editUnit: 'Edit unit',
  historyEmpty: 'No history.', from: 'from', to: 'to', now: 'now',
  catalog: 'Catalogue', catalogLead: 'Equipment types and models. Standard types are shared; models belong to your company.',
  models: 'Models', newModel: 'New model', standard: 'Standard', own: 'Own', noModels: 'No models of this type.', specs: 'Specifications', modelCount: '{n} models',
  equipment: 'Equipment', equipmentLead: 'Every physical unit with a serial number: where it is, its condition and its full history.', newUnit: 'New unit',
  search: 'Search serial or model', allTypes: 'All types', allStates: 'All', noUnits: 'No units yet.', noUnitsLead: 'Add units with their serial numbers – then install them into the plant’s positions.',
  unit: 'Unit', where2: 'Installed in', notInstalled: 'Not installed', qr: 'QR code', qrLead: 'Stick it on the unit. Scanning opens this unit.', print: 'Print', unitSpecs: 'Data for this unit',
  prev: 'Previous', next: 'Next', page: 'Page {n}', count: '{n} units',
  needModel: 'Add a model to the catalogue first.', goCatalog: 'Open catalogue',
  saved: 'Saved.', created: 'Added.', installed: 'Unit installed.', removedOk: 'Unit removed.', generated: '{n} positions created.',
  err: {
    code: 'Code: capital letters, digits, dot, dash (up to 40 characters).', duplicate: 'Something with this code / serial already exists.', parent_kind: 'This position cannot go there.', type_mismatch: 'The unit type does not fit this position.',
    not_installable: 'The unit or the position is not available for installation.', structure_size: 'The structure is too large (at most 20,000 strings).', exists: 'The plant already has positions with these codes.',
    required: 'Fill in the required fields.', number: 'Enter a number.', forbidden: 'Only the owner can do this.', inUse: 'Cannot delete: it has history or positions under it. Retire it instead.', generic: 'That did not work. Please try again.', nothing: 'Nothing is installed.', model: 'Choose a model.',
  },
};

export const equipmentCopy = (lang: Lang): EquipmentCopy => (lang === 'en' ? en : mk);
