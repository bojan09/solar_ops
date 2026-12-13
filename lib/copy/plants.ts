// Plants screens copy. Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Централи', lead: 'Сите централи на компанијата, на листа и на мапа.',
  add: 'Нова централа', edit: 'Уреди', save: 'Зачувај', saving: 'Се зачувува…', cancel: 'Откажи', delete: 'Избриши', deleting: 'Се брише…',
  list: 'Листа', map: 'Мапа', search: 'Пребарај по име, код или град', all: 'Сите', none: 'Нема централи.', noMatch: 'Ниедна централа не одговара на пребарувањето.',
  emptyTitle: 'Додадете ја првата централа', emptyLead: 'Внесете ги основните податоци и локацијата. Опремата и структурата доаѓаат потоа – рачно или со увоз.',
  emptyViewer: 'Сопственикот сè уште нема внесено централи.',
  count: '{n} централи', noLocation: 'без локација', locationMissing: '{n} без локација на мапата',
  fields: {
    code: 'Код', codeHint: 'Кратко, со големи букви и бројки, на пр. SK01', name: 'Назив', status: 'Состојба', city: 'Град', address: 'Адреса',
    location: 'Локација', commissioned_on: 'Пуштена во работа', mounting: 'Монтажа', dc_kwp: 'DC моќност (kWp)', ac_kw: 'AC моќност (kW)',
    export_limit_kw: 'Ограничување на извоз (kW)', grid_point: 'Точка на приклучок', voltage_level: 'Напонско ниво', dso: 'Оператор на дистрибутивен систем', description: 'Опис',
  },
  sections: { basics: 'Основно', location: 'Локација', technical: 'Технички податоци', grid: 'Мрежа' },
  statuses: { planned: 'Во план', commissioning: 'Во пуштање', operational: 'Работи', limited: 'Ограничено', out_of_service: 'Не работи', decommissioned: 'Повлечена' } as Record<string, string>,
  mountings: { ground: 'На земја', roof: 'На покрив', carport: 'Надстрешница', floating: 'Пловечка' } as Record<string, string>,
  notSet: '—',
  err: { code: 'Кодот мора да има 2–12 знаци: големи букви, бројки или цртичка.', name: 'Внесете назив (2–120 знаци).', status: 'Изберете состојба.', coords: 'Координатите не се важечки.', date: 'Датумот не е важечки.', number: 'Внесете позитивен број.', duplicate: 'Веќе постои централа со овој код.', forbidden: 'Само сопственикот може да ги менува централите.', confirm: 'Кодот не се совпаѓа.', inUse: 'Централата има опрема и не може да се избрише. Поставете ја состојбата „Повлечена“.', generic: 'Не успеа. Обидете се повторно.' } as Record<string, string>,
  saved: 'Зачувано.', created: 'Централата е додадена.', deleted: 'Централата е избришана.',
  deleteConfirm: 'Избриши ја централата?', deleteLead: 'Ова не може да се врати. Напишете го кодот {code} за потврда.', deleteType: 'Код за потврда',
  // Location picker
  pick: {
    title: 'Локација на мапата', tapHint: 'Допрете на мапата или повлечете го пинот.', paste: 'Координати или линк од мапа', pastePh: '41.9965, 21.4314 или линк од Google Maps',
    use: 'Користи', bad: 'Не ги препознаваме координатите. Пробајте „41.9965, 21.4314“ или линк од Google Maps.',
    search: 'Пребарај адреса', searchPh: 'Улица, место', find: 'Најди', searching: 'Се бара…', noResults: 'Нема резултати.', searchNote: 'Пребарувањето користи OpenStreetMap Nominatim.',
    myLocation: 'Моја локација', clear: 'Отстрани локација', outside: 'Точката е надвор од Македонија. Проверете дали е точна.', current: 'Избрано',
  },
  mapAll: 'Сите централи', directions: 'Насоки', open: 'Отвори', attribution: 'Карта © OpenStreetMap',
  detail: { overview: 'Преглед', created: 'Внесено', updated: 'Изменето', structureSoon: 'Структурата и опремата (инвертери, стрингови, панели) доаѓаат во следниот чекор.', openMap: 'Отвори на мапа', back: 'Централи' },
};
export type PlantsCopy = typeof mk;

const en: PlantsCopy = {
  title: 'Plants', lead: 'All of the company’s plants, as a list and on a map.',
  add: 'New plant', edit: 'Edit', save: 'Save', saving: 'Saving…', cancel: 'Cancel', delete: 'Delete', deleting: 'Deleting…',
  list: 'List', map: 'Map', search: 'Search by name, code or city', all: 'All', none: 'No plants.', noMatch: 'No plant matches the search.',
  emptyTitle: 'Add your first plant', emptyLead: 'Enter the basics and the location. Equipment and structure come next – by hand or by import.',
  emptyViewer: 'The owner has not added any plants yet.',
  count: '{n} plants', noLocation: 'no location', locationMissing: '{n} without a location on the map',
  fields: {
    code: 'Code', codeHint: 'Short, capital letters and digits, e.g. SK01', name: 'Name', status: 'Status', city: 'City', address: 'Address',
    location: 'Location', commissioned_on: 'Commissioned', mounting: 'Mounting', dc_kwp: 'DC capacity (kWp)', ac_kw: 'AC capacity (kW)',
    export_limit_kw: 'Export limit (kW)', grid_point: 'Grid connection point', voltage_level: 'Voltage level', dso: 'Distribution system operator', description: 'Description',
  },
  sections: { basics: 'Basics', location: 'Location', technical: 'Technical data', grid: 'Grid' },
  statuses: { planned: 'Planned', commissioning: 'Commissioning', operational: 'Operational', limited: 'Limited', out_of_service: 'Out of service', decommissioned: 'Decommissioned' },
  mountings: { ground: 'Ground', roof: 'Roof', carport: 'Carport', floating: 'Floating' },
  notSet: '—',
  err: { code: 'The code needs 2–12 characters: capital letters, digits or a dash.', name: 'Enter a name (2–120 characters).', status: 'Choose a status.', coords: 'The coordinates are not valid.', date: 'The date is not valid.', number: 'Enter a positive number.', duplicate: 'A plant with this code already exists.', forbidden: 'Only the owner can change plants.', confirm: 'The code does not match.', inUse: 'The plant has equipment and cannot be deleted. Set its status to “Decommissioned”.', generic: 'That did not work. Please try again.' },
  saved: 'Saved.', created: 'Plant added.', deleted: 'Plant deleted.',
  deleteConfirm: 'Delete the plant?', deleteLead: 'This cannot be undone. Type the code {code} to confirm.', deleteType: 'Code to confirm',
  pick: {
    title: 'Location on the map', tapHint: 'Tap the map or drag the pin.', paste: 'Coordinates or a map link', pastePh: '41.9965, 21.4314 or a Google Maps link',
    use: 'Use', bad: 'We can’t read those coordinates. Try “41.9965, 21.4314” or a Google Maps link.',
    search: 'Search an address', searchPh: 'Street, place', find: 'Find', searching: 'Searching…', noResults: 'No results.', searchNote: 'Search uses OpenStreetMap Nominatim.',
    myLocation: 'My location', clear: 'Remove location', outside: 'This point is outside North Macedonia. Check that it is right.', current: 'Selected',
  },
  mapAll: 'All plants', directions: 'Directions', open: 'Open', attribution: 'Map © OpenStreetMap',
  detail: { overview: 'Overview', created: 'Added', updated: 'Changed', structureSoon: 'Structure and equipment (inverters, strings, panels) come in the next step.', openMap: 'Open on map', back: 'Plants' },
};

export const plantsCopy = (lang: Lang): PlantsCopy => (lang === 'en' ? en : mk);
