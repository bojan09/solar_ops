// Guided tours: short spotlight walkthroughs of a screen. Each step points at an element marked with data-tour="…";
// a step whose element is missing on this screen (another role, an empty company, a phone layout) is skipped.
// Started with ?tour=<id> on the tour's screen (from the overview offer, a help article or an Academy lesson).
// Client-safe: no server imports. Text describes only what the screen does.
import type { Role } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import type { Slug } from '@/lib/help/meta';

type Text = [title: string, body: string];
type Step = { target?: string; mk: Text; en: Text };
type Tour = { screen: string; roles: Role[]; slugs: Slug[]; steps: Step[] };

const ALL: Role[] = ['owner', 'technician', 'viewer'];

export const TOURS = {
  start: {
    screen: '', roles: ALL, slugs: ['getting-started', 'overview'],
    steps: [
      { mk: ['Добредојдовте во SolarOps', 'Кратка тура низ прегледот. Со Esc ја прекинувате, со стрелките одите напред и назад.'],
        en: ['Welcome to SolarOps', 'A short tour of the overview. Esc stops it, the arrow keys go forward and back.'] },
      { target: 'nav', mk: ['Мени', 'Сите делови на апликацијата: налози, дефекти, аларми, производство, централи, опрема. На телефон главните се долу, останатите под „Повеќе“.'],
        en: ['Menu', 'Every part of the app: work orders, faults, alarms, production, plants, equipment. On a phone the main ones are at the bottom, the rest under “More”.'] },
      { target: 'actions', mk: ['Брзи акции', 'Најчестите работи со еден клик: пријава на дефект, нов налог или теренски режим, зависно од вашата улога.'],
        en: ['Quick actions', 'The most common tasks in one click: report a fault, a new work order or field mode, depending on your role.'] },
      { target: 'mine', mk: ['Моја работа', 'Налозите доделени вам, со рокот и приоритетот.'],
        en: ['My work', 'The work orders assigned to you, with due date and priority.'] },
      { target: 'attention', mk: ['Треба внимание', 'Што бара акција сега. Кога нема ништо итно, тоа пишува тука.'],
        en: ['Needs attention', 'What needs action now. When nothing is urgent, it says so here.'] },
      { target: 'stats', mk: ['Брз преглед', 'Бројките за компанијата на еден поглед; картичките водат до деталите.'],
        en: ['At a glance', 'The company’s numbers at a glance; the cards lead to the details.'] },
      { target: 'help', mk: ['Помош за секоја страница', 'Копчето ? го отвора написот за екранот на кој сте.'],
        en: ['Help on every page', 'The ? button opens the article for the screen you are on.'] },
      { target: 'bell', mk: ['Известувања', 'Доделени и завршени налози, критични дефекти и нови обуки.'],
        en: ['Notifications', 'Assigned and completed work orders, critical faults and new training.'] },
      { target: 'academy', mk: ['Академија', 'Обука за вашата улога: кратки лекции, тест по модул и сертификат.'],
        en: ['Academy', 'Training for your role: short lessons, a test per module and a certificate.'] },
    ],
  },
  'work-orders': {
    screen: '/work-orders', roles: ALL, slugs: ['work-orders', 'my-work-orders'],
    steps: [
      { target: 'wo-new', mk: ['Нов налог', 'Отворете го за да направите налог: централа, опис на работата, приоритет, извршител и рок.'],
        en: ['New work order', 'Open it to create a work order: plant, description of the work, priority, assignee and due date.'] },
      { target: 'wo-filters', mk: ['Филтри', 'Префрлувајте меѓу активни, ваши, завршени и сите налози.'],
        en: ['Filters', 'Switch between active, your own, completed and all work orders.'] },
      { target: 'wo-list', mk: ['Налози', 'Секој ред покажува статус, приоритет, рок и извршител. Кликнете за детали и чекори.'],
        en: ['Work orders', 'Each row shows status, priority, due date and assignee. Click for details and steps.'] },
    ],
  },
  faults: {
    screen: '/faults', roles: ALL, slugs: ['faults'],
    steps: [
      { target: 'fault-report', mk: ['Пријави дефект', 'Изберете централа и позиција, опишете го проблемот и колку е сериозен.'],
        en: ['Report a fault', 'Choose the plant and position, describe the problem and how serious it is.'] },
      { target: 'fault-filters', mk: ['Статус', 'Отворени, со налог, решени, отфрлени или сите дефекти.'],
        en: ['Status', 'Open faults, faults with a work order, resolved, dismissed or all.'] },
      { target: 'fault-list', mk: ['Дефекти', 'Број, сериозност, статус и местото на дефектот. Кликнете за детали.'],
        en: ['Faults', 'Number, severity, status and where the fault is. Click for details.'] },
    ],
  },
  plants: {
    screen: '/plants', roles: ALL, slugs: ['plants'],
    steps: [
      { target: 'plant-add', mk: ['Нова централа', 'Внесете ја централата, па нејзината структура и опрема.'],
        en: ['New plant', 'Add the plant, then its structure and equipment.'] },
      { target: 'plant-search', mk: ['Пребарување', 'По име, шифра или град, и по статус.'],
        en: ['Search', 'By name, code or city, and by status.'] },
      { target: 'plant-view', mk: ['Листа или мапа', 'Централите како картички или на мапа.'],
        en: ['List or map', 'The plants as cards or on a map.'] },
      { target: 'plant-list', mk: ['Централи', 'Кликнете централа за структура, опрема, контакти и историја.'],
        en: ['Plants', 'Click a plant for its structure, equipment, contacts and history.'] },
    ],
  },
  team: {
    screen: '/team', roles: ['owner'], slugs: ['team'],
    steps: [
      { target: 'team-invite', mk: ['Покани', 'QR / линк за придружување за повеќе луѓе, или покана по е-пошта за една адреса.'],
        en: ['Invitations', 'A QR / join link for several people, or an email invitation for one address.'] },
      { target: 'team-pending', mk: ['Чекаат одобрување', 'Кој се придружил преку линкот; одобрете го и изберете му улога.'],
        en: ['Waiting for approval', 'Who joined with the link; approve them and choose their role.'] },
      { target: 'team-members', mk: ['Членови', 'Активните членови; улогата може да се смени или членот да се отстрани.'],
        en: ['Members', 'Active members; change a role or remove a member.'] },
    ],
  },
} satisfies Record<string, Tour>;

export type TourId = keyof typeof TOURS;
export const isTour = (v: unknown): v is TourId => typeof v === 'string' && Object.hasOwn(TOURS, v);

// The tour for a screen (path after /app/<orgId>), if this role has one there.
export function tourForScreen(rest: string, role: Role): TourId | null {
  const id = (Object.keys(TOURS) as TourId[]).find((k) => TOURS[k].screen === rest);
  return id && (TOURS[id].roles as Role[]).includes(role) ? id : null;
}

// The tour that shows a help article on screen, if any.
export function tourForSlug(slug: string, role: Role): TourId | null {
  const id = (Object.keys(TOURS) as TourId[]).find((k) => (TOURS[k].slugs as string[]).includes(slug));
  return id && (TOURS[id].roles as Role[]).includes(role) ? id : null;
}

export const tourSteps = (id: TourId, lang: Lang) => TOURS[id].steps.map((s: Step) => {
  const [title, body] = lang === 'en' ? s.en : s.mk;
  return { target: s.target ?? null, title, body };
});
export const tourHref = (orgId: string, id: TourId) => `/app/${orgId}${TOURS[id].screen}?tour=${id}`;
