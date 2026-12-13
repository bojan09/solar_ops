// Privacy policy and terms of use. DRAFT: needs the operator's legal details and a legal review before launch.
// Placeholders in [brackets] are shown on the page on purpose, so an unfinished draft is never mistaken for final text.
import type { Lang } from '@/lib/i18n';

export type LegalDoc = { title: string; updated: string; draft: string; intro: string; sections: { h: string; p: string[] }[] };

const OPERATOR_MK = '[Назив на правното лице, адреса, ЕМБС]';
const OPERATOR_EN = '[Legal entity name, address, company number]';
const CONTACT = '[contact e-mail]';

const privacyMk: LegalDoc = {
  title: 'Политика за приватност',
  updated: 'Последна измена: 13.12.2026',
  draft: 'Нацрт. Текстот чека правна проверка и податоци за правното лице пред официјалното пуштање.',
  intro: 'Оваа политика објаснува кои лични податоци ги обработува SolarOps, зошто, колку долго и кои се вашите права. Се применува Законот за заштита на личните податоци на Република Северна Македонија.',
  sections: [
    { h: 'Контролор', p: [`Контролор на податоците е ${OPERATOR_MK}. Контакт за прашања за приватност: ${CONTACT}.`] },
    { h: 'Кои податоци ги обработуваме', p: [
      'Податоци за сметката: адреса на е-пошта, име и слика од профилот ако се најавите со Google.',
      'Податоци за членство: на кои компании припаѓате, вашата улога и кога сте одобрени.',
      'Податоци што ги внесувате вие или вашата компанија: централи, опрема, дефекти, работни налози, фотографии и документи.',
      'Технички податоци: колачиња за најава и избран јазик, и евиденција за безбедност (на пр. време на најава).',
    ] },
    { h: 'Зошто и врз која основа', p: [
      'За да ви ја дадеме услугата (договор): најава, пристап до компанијата, работа со податоците на централите.',
      'За безбедност и спречување злоупотреба (легитимен интерес).',
      'За законски обврски, кога ги има.',
    ] },
    { h: 'Обработувачи', p: [
      'Supabase (база на податоци и најава), со сервери во Лондон, Обединето Кралство.',
      'Vercel (хостирање на веб-апликацијата).',
      'Google (само ако изберете најава со Google).',
      'Resend (испраќање е-пошта), кога ќе биде вклучено.',
      'Ако се воведе автоматско читање документи со вештачка интелигенција, документите ќе се праќаат до давателот на таа услуга; ова ќе биде наведено тука пред да се вклучи.',
    ] },
    { h: 'Колку долго', p: ['Податоците ги чуваме додека е активна сметката или компанијата. По бришење, ги бришеме или анонимизираме во разумен рок, освен ако законот бара подолго чување.'] },
    { h: 'Колачиња', p: ['Користиме само неопходни колачиња: за најава (сесија) и за избран јазик. Не користиме колачиња за рекламирање или следење.'] },
    { h: 'Вашите права', p: [`Имате право на пристап, исправка, бришење, ограничување, преносливост и приговор. Пишете ни на ${CONTACT}. Имате право на приговор до Агенцијата за заштита на личните податоци.`] },
    { h: 'Безбедност', p: ['Пристапот е одделен по компанија уште во базата на податоци. Врските се шифрирани (HTTPS). Сопственикот на компанијата одлучува кој е член.'] },
  ],
};

const privacyEn: LegalDoc = {
  title: 'Privacy policy',
  updated: 'Last updated: 13 December 2026',
  draft: 'Draft. This text awaits a legal review and the operator’s company details before the official launch.',
  intro: 'This policy explains what personal data SolarOps processes, why, for how long, and what your rights are. The Law on Personal Data Protection of the Republic of North Macedonia applies.',
  sections: [
    { h: 'Controller', p: [`The data controller is ${OPERATOR_EN}. Privacy contact: ${CONTACT}.`] },
    { h: 'What we process', p: [
      'Account data: e-mail address, and name and profile picture if you sign in with Google.',
      'Membership data: which companies you belong to, your role and when you were approved.',
      'Data you or your company enter: plants, equipment, faults, work orders, photos and documents.',
      'Technical data: cookies for sign-in and language, and security logs (e.g. sign-in times).',
    ] },
    { h: 'Why, and on what basis', p: [
      'To provide the service (contract): sign-in, company access, working with plant data.',
      'For security and abuse prevention (legitimate interest).',
      'For legal obligations, where they exist.',
    ] },
    { h: 'Processors', p: [
      'Supabase (database and sign-in), with servers in London, United Kingdom.',
      'Vercel (hosting of the web app).',
      'Google (only if you choose Google sign-in).',
      'Resend (sending e-mail), once enabled.',
      'If automatic document reading with AI is introduced, documents will be sent to that provider; it will be listed here before it is switched on.',
    ] },
    { h: 'Retention', p: ['We keep data while the account or company is active. After deletion we delete or anonymise it within a reasonable time, unless the law requires longer storage.'] },
    { h: 'Cookies', p: ['We use only necessary cookies: for sign-in (session) and for your language. No advertising or tracking cookies.'] },
    { h: 'Your rights', p: [`You have the right of access, correction, deletion, restriction, portability and objection. Write to ${CONTACT}. You may complain to the Personal Data Protection Agency.`] },
    { h: 'Security', p: ['Access is separated per company in the database itself. Connections are encrypted (HTTPS). The company owner decides who is a member.'] },
  ],
};

const termsMk: LegalDoc = {
  title: 'Услови за користење',
  updated: 'Последна измена: 13.12.2026',
  draft: 'Нацрт. Текстот чека правна проверка и податоци за правното лице пред официјалното пуштање.',
  intro: `SolarOps е услуга за одржување на соларни централи што ја обезбедува ${OPERATOR_MK}. Со отворање сметка ги прифаќате овие услови.`,
  sections: [
    { h: 'Сметка', p: ['Одговорни сте за сметката и за пристапот до вашата е-пошта. Податоците за сметката мора да бидат точни.'] },
    { h: 'Компании и улоги', p: ['Кој отвора компанија станува нејзин сопственик. Сопственикот ги одобрува членовите и им дава улога (сопственик, техничар, набљудувач) и е одговорен за тоа кој има пристап.'] },
    { h: 'Вашите податоци', p: ['Податоците што ги внесувате остануваат ваши. Ни давате право да ги чуваме и обработуваме само за да ја дадеме услугата.'] },
    { h: 'Дозволено користење', p: ['Не смеете да ја злоупотребувате услугата, да пристапувате до туѓи податоци или да ја попречувате работата на системот.'] },
    { h: 'Достапност', p: ['Се трудиме услугата да биде достапна и точна, но не гарантираме непрекината работа. Пресметките (на пр. изгубена енергија) се проценки и не заменуваат стручна или финансиска проценка.'] },
    { h: 'Цени', p: ['Условите за плаќање, ако ги има, ќе бидат објавени и прифатени пред да се применат.'] },
    { h: 'Промени и престанок', p: ['Можеме да ги измениме условите со претходно известување. Можете да престанете да ја користите услугата во секое време.'] },
    { h: 'Контакт', p: [`${CONTACT}`] },
  ],
};

const termsEn: LegalDoc = {
  title: 'Terms of use',
  updated: 'Last updated: 13 December 2026',
  draft: 'Draft. This text awaits a legal review and the operator’s company details before the official launch.',
  intro: `SolarOps is a solar plant maintenance service provided by ${OPERATOR_EN}. By creating an account you accept these terms.`,
  sections: [
    { h: 'Account', p: ['You are responsible for your account and for access to your e-mail. Account details must be accurate.'] },
    { h: 'Companies and roles', p: ['Whoever opens a company becomes its owner. The owner approves members, gives them a role (owner, technician, viewer) and is responsible for who has access.'] },
    { h: 'Your data', p: ['Data you enter stays yours. You grant us the right to store and process it only to provide the service.'] },
    { h: 'Acceptable use', p: ['You may not misuse the service, access other people’s data or disrupt the system.'] },
    { h: 'Availability', p: ['We aim for the service to be available and accurate but do not guarantee uninterrupted operation. Calculations (e.g. lost energy) are estimates and do not replace expert or financial assessment.'] },
    { h: 'Prices', p: ['Payment terms, if any, will be published and accepted before they apply.'] },
    { h: 'Changes and termination', p: ['We may change these terms with prior notice. You can stop using the service at any time.'] },
    { h: 'Contact', p: [`${CONTACT}`] },
  ],
};

export const legalDoc = (doc: 'privacy' | 'terms', lang: Lang): LegalDoc =>
  doc === 'privacy' ? (lang === 'en' ? privacyEn : privacyMk) : lang === 'en' ? termsEn : termsMk;
