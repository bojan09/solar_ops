// Privacy policy and terms of use. The operator's details come from environment variables (lib/legal-entity.ts);
// missing ones are shown as [placeholders] on purpose, so an unfinished draft is never mistaken for final text.
// Keep the processors and retention periods in step with the code: storage_gc, notifications (90 days),
// app_errors (30 days), .github/workflows/database.yml (30 days), offline field mode (device storage).
import type { Lang } from '@/lib/i18n';
import type { Operator } from '@/lib/legal-entity';

export type LegalDoc = { title: string; updated: string; draft: string | null; intro: string; sections: { h: string; p: string[] }[] };

const UPDATED = { mk: 'Последна измена: 14.12.2026', en: 'Last updated: 14 December 2026' };
const DRAFT = {
  mk: 'Нацрт. Текстот чека правна проверка и податоци за правното лице пред официјалното пуштање.',
  en: 'Draft. This text awaits a legal review and the operator’s company details before the official launch.',
};

function who(op: Operator, lang: Lang) {
  if (!op.name) return lang === 'en' ? '[Legal entity name, address, company number]' : '[Назив на правното лице, адреса, ЕМБС]';
  const id = op.id ? (lang === 'en' ? `, company no. ${op.id}` : `, ЕМБС ${op.id}`) : '';
  return `${op.name}${op.address ? `, ${op.address}` : ''}${id}`;
}
const mail = (op: Operator, lang: Lang) => op.email || (lang === 'en' ? '[contact e-mail]' : '[е-пошта за контакт]');

function privacyMk(op: Operator): LegalDoc {
  const contact = mail(op, 'mk');
  return {
    title: 'Политика за приватност',
    updated: UPDATED.mk,
    draft: op.final ? null : DRAFT.mk,
    intro: 'Оваа политика објаснува кои лични податоци ги обработува SolarOps, зошто, колку долго и кои се вашите права. Се применува Законот за заштита на личните податоци на Република Северна Македонија.',
    sections: [
      { h: 'Контролор', p: [`Контролор на податоците е ${who(op, 'mk')}. Контакт за прашања за приватност: ${contact}.`] },
      { h: 'Кои податоци ги обработуваме', p: [
        'Податоци за сметката: адреса на е-пошта, име и слика од профилот ако се најавите со Google, избран јазик.',
        'Податоци за членство: на кои компании припаѓате, вашата улога и кога сте одобрени.',
        'Податоци што ги внесувате вие или вашата компанија: централи, опрема, дефекти, работни налози, коментари, производство, рокови, контакти, фотографии и документи.',
        'Известувања: што ви е испратено и дали е прочитано; ако вклучите известувања на уредот, адресата за испорака што ја дава прелистувачот.',
        'Теренски режим: промените направени без интернет го чуваат времето на уредот кога се направени.',
        'Технички податоци: колачиња за најава и јазик, евиденција за безбедност (на пр. време на најава) и извештаи за грешки во апликацијата (адреса на страницата без параметри, прелистувач, текст на грешката).',
      ] },
      { h: 'Зошто и врз која основа', p: [
        'За да ви ја дадеме услугата (договор): најава, пристап до компанијата, работа со податоците на централите, известувања.',
        'За безбедност, отстранување грешки и спречување злоупотреба (легитимен интерес).',
        'За законски обврски, кога ги има.',
      ] },
      { h: 'Обработувачи', p: [
        'Supabase (база на податоци, најава, складирање датотеки и позадински функции), со сервери во Лондон, Обединето Кралство.',
        'Vercel (хостирање на веб-апликацијата).',
        'Google (најава со Google, само ако ја изберете).',
        `${op.emailProvider} (испраќање е-пошта: кодови за најава, покани и известувања).`,
        'Услугата за известувања на вашиот прелистувач (Google, Apple или Mozilla), само ако вклучите известувања на уредот; добива само текстот на известувањето.',
        'OpenStreetMap Foundation (мапи и пребарување адреси): при прикажување мапа или пребарување, вашата IP-адреса стигнува до нивните сервери.',
        'GitHub (шифрирани ноќни копии на базата, чувани 30 дена, за обнова по дефект).',
        'Ако се воведе автоматско читање документи со вештачка интелигенција, документите ќе се праќаат до давателот на таа услуга; ова ќе биде наведено тука пред да се вклучи.',
      ] },
      { h: 'Колку долго', p: [
        'Податоците на компанијата и сметката ги чуваме додека се активни. Бришењето е веднаш; копиите за обнова исчезнуваат најдоцна за 30 дена.',
        'Известувања: 90 дена. Извештаи за грешки: 30 дена. Податоците за теренскиот режим на уредот: до одјава.',
        'Подолго само ако законот тоа го бара.',
      ] },
      { h: 'Колачиња и складирање на уредот', p: ['Користиме само неопходни колачиња: за најава (сесија) и за избран јазик. За теренскиот режим, апликацијата чува копија од вашите налози и неиспратени промени на уредот; се брише при одјава. Не користиме колачиња за рекламирање или следење.'] },
      { h: 'Вашите права', p: [
        'Имате право на пристап, исправка, бришење, ограничување, преносливост и приговор.',
        'Сами можете да ги преземете вашите податоци и да ја избришете сметката (Сметка). Сопственикот може да ги преземе и избрише сите податоци на компанијата (Поставки → Податоци).',
        `За сè друго пишете ни на ${contact}. Имате право на приговор до Агенцијата за заштита на личните податоци.`,
      ] },
      { h: 'Безбедност', p: ['Пристапот е одделен по компанија уште во базата на податоци. Врските се шифрирани (HTTPS), а копиите за обнова се шифрирани. Сопственикот на компанијата одлучува кој е член.'] },
    ],
  };
}

function privacyEn(op: Operator): LegalDoc {
  const contact = mail(op, 'en');
  return {
    title: 'Privacy policy',
    updated: UPDATED.en,
    draft: op.final ? null : DRAFT.en,
    intro: 'This policy explains what personal data SolarOps processes, why, for how long, and what your rights are. The Law on Personal Data Protection of the Republic of North Macedonia applies.',
    sections: [
      { h: 'Controller', p: [`The data controller is ${who(op, 'en')}. Privacy contact: ${contact}.`] },
      { h: 'What we process', p: [
        'Account data: e-mail address, name and profile picture if you sign in with Google, chosen language.',
        'Membership data: which companies you belong to, your role and when you were approved.',
        'Data you or your company enter: plants, equipment, faults, work orders, comments, production, deadlines, contacts, photos and documents.',
        'Notifications: what was sent to you and whether it was read; if you turn on device notifications, the delivery address your browser provides.',
        'Field mode: changes made without internet keep the device time at which they were made.',
        'Technical data: cookies for sign-in and language, security logs (e.g. sign-in times) and app error reports (page address without parameters, browser, error text).',
      ] },
      { h: 'Why, and on what basis', p: [
        'To provide the service (contract): sign-in, company access, working with plant data, notifications.',
        'For security, fixing errors and abuse prevention (legitimate interest).',
        'For legal obligations, where they exist.',
      ] },
      { h: 'Processors', p: [
        'Supabase (database, sign-in, file storage and background functions), with servers in London, United Kingdom.',
        'Vercel (hosting of the web app).',
        'Google (Google sign-in, only if you choose it).',
        `${op.emailProvider} (sending e-mail: sign-in codes, invitations and notifications).`,
        'Your browser’s push service (Google, Apple or Mozilla), only if you turn on device notifications; it receives only the notification text.',
        'OpenStreetMap Foundation (maps and address search): when a map is shown or you search, your IP address reaches their servers.',
        'GitHub (encrypted nightly database copies, kept 30 days, for recovery after a failure).',
        'If automatic document reading with AI is introduced, documents will be sent to that provider; it will be listed here before it is switched on.',
      ] },
      { h: 'Retention', p: [
        'Company and account data are kept while active. Deletion is immediate; recovery copies are gone within 30 days.',
        'Notifications: 90 days. Error reports: 30 days. Field-mode data on your device: until you sign out.',
        'Longer only where the law requires it.',
      ] },
      { h: 'Cookies and device storage', p: ['We use only necessary cookies: for sign-in (session) and for your language. For field mode the app keeps a copy of your work orders and unsent changes on your device; it is erased when you sign out. No advertising or tracking cookies.'] },
      { h: 'Your rights', p: [
        'You have the right of access, correction, deletion, restriction, portability and objection.',
        'You can download your data and delete your account yourself (Account). An owner can download and delete all of a company’s data (Settings → Data).',
        `For anything else write to ${contact}. You may complain to the Personal Data Protection Agency.`,
      ] },
      { h: 'Security', p: ['Access is separated per company in the database itself. Connections are encrypted (HTTPS) and recovery copies are encrypted. The company owner decides who is a member.'] },
    ],
  };
}

function termsMk(op: Operator): LegalDoc {
  return {
    title: 'Услови за користење',
    updated: UPDATED.mk,
    draft: op.final ? null : DRAFT.mk,
    intro: `SolarOps е услуга за одржување на соларни централи што ја обезбедува ${who(op, 'mk')}. Со отворање сметка ги прифаќате овие услови.`,
    sections: [
      { h: 'Сметка', p: ['Одговорни сте за сметката и за пристапот до вашата е-пошта. Податоците за сметката мора да бидат точни.'] },
      { h: 'Компании и улоги', p: ['Кој отвора компанија станува нејзин сопственик. Сопственикот ги одобрува членовите и им дава улога (сопственик, техничар, набљудувач) и е одговорен за тоа кој има пристап.'] },
      { h: 'Вашите податоци', p: ['Податоците што ги внесувате остануваат ваши. Ни давате право да ги чуваме и обработуваме само за да ја дадеме услугата. Сопственикот може во секое време да ги преземе или избрише.'] },
      { h: 'Дозволено користење', p: ['Не смеете да ја злоупотребувате услугата, да пристапувате до туѓи податоци или да ја попречувате работата на системот.'] },
      { h: 'Достапност', p: ['Се трудиме услугата да биде достапна и точна, но не гарантираме непрекината работа. Пресметките (на пр. изгубена енергија) се проценки и не заменуваат стручна или финансиска проценка.'] },
      { h: 'Цени', p: ['Условите за плаќање, ако ги има, ќе бидат објавени и прифатени пред да се применат.'] },
      { h: 'Промени и престанок', p: ['Можеме да ги измениме условите со претходно известување. Можете да престанете да ја користите услугата во секое време.'] },
      { h: 'Контакт', p: [mail(op, 'mk')] },
    ],
  };
}

function termsEn(op: Operator): LegalDoc {
  return {
    title: 'Terms of use',
    updated: UPDATED.en,
    draft: op.final ? null : DRAFT.en,
    intro: `SolarOps is a solar plant maintenance service provided by ${who(op, 'en')}. By creating an account you accept these terms.`,
    sections: [
      { h: 'Account', p: ['You are responsible for your account and for access to your e-mail. Account details must be accurate.'] },
      { h: 'Companies and roles', p: ['Whoever opens a company becomes its owner. The owner approves members, gives them a role (owner, technician, viewer) and is responsible for who has access.'] },
      { h: 'Your data', p: ['Data you enter stays yours. You grant us the right to store and process it only to provide the service. The owner can download or delete it at any time.'] },
      { h: 'Acceptable use', p: ['You may not misuse the service, access other people’s data or disrupt the system.'] },
      { h: 'Availability', p: ['We aim for the service to be available and accurate but do not guarantee uninterrupted operation. Calculations (e.g. lost energy) are estimates and do not replace expert or financial assessment.'] },
      { h: 'Prices', p: ['Payment terms, if any, will be published and accepted before they apply.'] },
      { h: 'Changes and termination', p: ['We may change these terms with prior notice. You can stop using the service at any time.'] },
      { h: 'Contact', p: [mail(op, 'en')] },
    ],
  };
}

export const legalDoc = (doc: 'privacy' | 'terms', lang: Lang, op: Operator): LegalDoc =>
  doc === 'privacy' ? (lang === 'en' ? privacyEn(op) : privacyMk(op)) : lang === 'en' ? termsEn(op) : termsMk(op);
