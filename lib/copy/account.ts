// Account and company data (export, delete). Macedonian is the source; English mirrors it key by key.
import type { Lang } from '@/lib/i18n';

const mk = {
  account: 'Мој профил', accountLead: 'Вашите податоци и сметка.', email: 'Е-пошта', companies: 'Компании', back: 'Назад кон компаниите',
  exportMine: 'Преземи ги моите податоци', exportMineLead: 'Профил, членства и известувања во JSON фајл.',
  deleteMine: 'Избриши ја мојата сметка', deleteMineLead: 'Сметката и сите ваши известувања се бришат засекогаш. Компаниите каде што сте единствен член се бришат со неа. Ако сте единствен сопственик на компанија со други членови, прво предадете ја или избришете ја компанијата.',
  typeEmail: 'За потврда, напишете ја вашата е-пошта', deleteForever: 'Избриши засекогаш',
  data: 'Податоци', exportOrg: 'Извези ги сите податоци на компанијата', exportOrgLead: 'Централи, структура, опрема, дефекти, налози, аларми, производство, рокови и контакти во еден JSON фајл (без фотографиите).',
  deleteOrg: 'Избриши ја компанијата', deleteOrgLead: 'Сите централи, опрема, налози, фотографии и податоци на компанијата се бришат засекогаш за сите членови. Прво извезете ги податоците ако ви требаат.',
  typeName: 'За потврда, напишете го точното име на компанијата', saving: 'Се брише…',
  err: { confirm: 'Внесеното не се совпаѓа.', last_owner: 'Вие сте единствен сопственик на компанија со други членови. Направете друг член сопственик или избришете ја компанијата.', forbidden: 'Немате дозвола за ова.', generic: 'Не успеа. Обидете се повторно.' } as Record<string, string>,
  deleted: 'Компанијата е избришана.',
  mail: 'Известувања по е-пошта', mailLead: 'Нов налог за вас, критичен дефект и дневен преглед (за сопственици), испратени и на е-пошта.',
  mailOn: 'Вклучени', mailOff: 'Исклучени', mailTurnOn: 'Вклучи', mailTurnOff: 'Исклучи', mailSaved: 'Зачувано.',
};
export type AccountCopy = typeof mk;

const en: AccountCopy = {
  account: 'My profile', accountLead: 'Your data and account.', email: 'Email', companies: 'Companies', back: 'Back to companies',
  exportMine: 'Download my data', exportMineLead: 'Profile, memberships and notifications as a JSON file.',
  deleteMine: 'Delete my account', deleteMineLead: 'Your account and all your notifications are deleted for good. Companies where you are the only member are deleted with it. If you are the only owner of a company with other members, hand it over or delete the company first.',
  typeEmail: 'To confirm, type your email', deleteForever: 'Delete for good',
  data: 'Data', exportOrg: 'Export all company data', exportOrgLead: 'Plants, structure, equipment, faults, work orders, alarms, production, deadlines and contacts in one JSON file (photos not included).',
  deleteOrg: 'Delete the company', deleteOrgLead: 'All plants, equipment, work orders, photos and data of the company are deleted for good for every member. Export the data first if you need it.',
  typeName: 'To confirm, type the exact company name', saving: 'Deleting…',
  err: { confirm: 'What you typed does not match.', last_owner: 'You are the only owner of a company with other members. Make another member an owner or delete the company.', forbidden: 'You do not have permission for this.', generic: 'That did not work. Try again.' },
  deleted: 'The company was deleted.',
  mail: 'E-mail notifications', mailLead: 'A new work order for you, a critical fault and the daily summary (for owners), also sent by e-mail.',
  mailOn: 'On', mailOff: 'Off', mailTurnOn: 'Turn on', mailTurnOff: 'Turn off', mailSaved: 'Saved.',
};
export const accountCopy = (lang: Lang) => (lang === 'en' ? en : mk);
