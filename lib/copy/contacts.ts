// Contacts copy (mk source, en mirror).
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Контакти', lead: 'Луѓе и служби надвор од компанијата што централите ги трошат: ОДС, осигурување, сопственик на земјиштето, обезбедување, сервис, итни служби.',
  add: 'Нов контакт', edit: 'Уреди', save: 'Зачувај', saving: 'Се зачувува…', archive: 'Архивирај', call: 'Повикај', email: 'Е-пошта',
  none: 'Нема контакти.', noneLead: 'Додајте ги броевите што треба да се при рака на терен – најпрво итните.',
  plantSection: 'Контакти за оваа централа', all: 'Сите контакти', allPlants: 'Сите централи', onlyPlants: 'Само за избраните централи',
  emergencyBadge: 'Итно',
  fields: { kind: 'Вид', name: 'Име', organisation: 'Организација', phone: 'Телефон', phone2: 'Втор телефон', email: 'Е-пошта', notes: 'Белешки', emergency: 'Итен контакт (секогаш прв, со копче за повик)', plants: 'Важи за' },
  kinds: { dso: 'ОДС (дистрибутивна мрежа)', emergency: 'Итна служба', insurer: 'Осигурување', landowner: 'Сопственик на земјиште', security: 'Обезбедување', cleaning: 'Чистење', service: 'Сервис', supplier: 'Добавувач', authority: 'Институција', other: 'Друго' } as Record<string, string>,
  saved: 'Зачувано.', created: 'Контактот е додаден.', archived: 'Контактот е архивиран.',
  err: { name: 'Внесете име (2–120 знаци).', contact: 'Внесете телефон или е-пошта.', phone: 'Телефонот не е важечки.', email: 'Е-поштата не е важечка.', forbidden: 'Само сопственикот може да ги менува контактите.', generic: 'Не успеа. Обидете се повторно.' } as Record<string, string>,
};
export type ContactsCopy = typeof mk;

const en: ContactsCopy = {
  title: 'Contacts', lead: 'People and services outside the company that the plants rely on: grid operator, insurer, landowner, security, service, emergency numbers.',
  add: 'New contact', edit: 'Edit', save: 'Save', saving: 'Saving…', archive: 'Archive', call: 'Call', email: 'Email',
  none: 'No contacts yet.', noneLead: 'Add the numbers people need at hand in the field – emergency ones first.',
  plantSection: 'Contacts for this plant', all: 'All contacts', allPlants: 'All plants', onlyPlants: 'Only the selected plants',
  emergencyBadge: 'Emergency',
  fields: { kind: 'Type', name: 'Name', organisation: 'Organisation', phone: 'Phone', phone2: 'Second phone', email: 'Email', notes: 'Notes', emergency: 'Emergency contact (always first, with a call button)', plants: 'Applies to' },
  kinds: { dso: 'Grid operator (DSO)', emergency: 'Emergency service', insurer: 'Insurer', landowner: 'Landowner', security: 'Security', cleaning: 'Cleaning', service: 'Service', supplier: 'Supplier', authority: 'Authority', other: 'Other' },
  saved: 'Saved.', created: 'Contact added.', archived: 'Contact archived.',
  err: { name: 'Enter a name (2–120 characters).', contact: 'Enter a phone or an email.', phone: 'The phone number is not valid.', email: 'The email is not valid.', forbidden: 'Only the owner can change contacts.', generic: 'That did not work. Please try again.' },
};

export const contactsCopy = (lang: Lang): ContactsCopy => (lang === 'en' ? en : mk);
export const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, '')}`;
