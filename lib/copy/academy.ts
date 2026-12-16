// Academy screens. Macedonian is the source; English mirrors it.
import type { Lang } from '@/lib/i18n';

const mk = {
  title: 'Академија', lead: 'Обука за вашата улога: кратки лекции, тест по секој модул и сертификат на крај.',
  myPaths: 'Мои патеки', yours: 'За вашата улога', assigned: 'Доделена', due: 'Рок: {d}', overdue: 'Рокот помина: {d}',
  progress: '{read} од {total} лекции', minutesLeft: 'уште ~{m} мин', start: 'Почни', resume: 'Продолжи', review: 'Прегледај', done: 'Завршено',
  certificate: 'Сертификат', getCertificate: 'Земи сертификат', viewCertificate: 'Види сертификат',
  module: 'Модул {n}', locked: 'Се отклучува кога ќе го завршите претходниот модул.', lessons: 'Лекции', read: 'Прочитано',
  test: 'Тест', testLead: '{n} прашања · за поминување треба {p}%', testLockedLessons: 'Прво прочитајте ги сите лекции од модулот.',
  testPassed: 'Положен ({s}/{t})', testBest: 'Најдобро: {s}/{t}', takeTest: 'Започни тест', retake: 'Обиди се повторно',
  markRead: 'Означи како прочитано', next: 'Следна лекција', back: 'Назад кон патеката', toTest: 'На тестот', readDone: 'Прочитано ✓',
  submit: 'Предај', answerAll: 'Одговорете на сите прашања.', resultPass: 'Положивте: {s} од {t} точни.', resultFail: 'Не положивте: {s} од {t} точни. Потребно е {p}%. Прочитајте ги повторно лекциите и обидете се пак.',
  right: 'Точно', wrong: 'Неточно', backToPath: 'Назад кон патеката',
  team: 'Тим', teamLead: 'Напредок на членовите по нивната патека и доделените патеки.', member: 'Член', path: 'Патека', noPath: '—',
  assign: 'Додели патека', assignTitle: 'Доделете обука', person: 'Член', dueOpt: 'Рок (по избор)', assignBtn: 'Додели', unassign: 'Отстрани',
  assignedOk: 'Патеката е доделена; членот доби известување.', unassignedOk: 'Доделувањето е отстрането.',
  certTitle: 'Сертификат за завршена обука', certLine: 'ја заврши патеката', certAt: 'во компанијата', certIssued: 'Издаден', certNo: 'Број', print: 'Печати / PDF',
  practice: 'Вежби', practiceLead: 'Вежбајте во вежбална компанија со измислени податоци: една централа, два дефекти и еден налог доделен вам. Вашата вистинска компанија останува недопрена.',
  practiceCreate: 'Направи вежбална компанија', practiceOpen: 'Отвори вежбална компанија', practiceDelete: 'Избриши ја вежбалната компанија', practiceNote: 'Само вие ја гледате; се брише сама по 30 дена.',
  practiceOk: 'Вежбалната компанија е подготвена.', practiceDeleted: 'Вежбалната компанија е избришана.', exercisesDone: 'Ги завршивте сите вежби.', doIt: 'Направи',
  ex: {
    plant: ['Додадете централа', 'Внесете нова централа со шифра и име.'],
    report: ['Пријавете дефект', 'Пријавете дефект на која било позиција на „Вежба Исток“.'],
    wo_from_fault: ['Направете налог од дефект', 'Отворете го дефектот за INV02 и направете налог од него.'],
    start: ['Започнете налог', 'Во вашите налози започнете го налогот за чистење.'],
    complete: ['Завршете налог', 'Опишете што е направено (најмалку 10 зборови) и завршете го налогот.'],
    close: ['Затворете завршен налог', 'Проверете го завршениот налог и затворете го.'],
  } as Record<string, [string, string]>,
  err: { locked: 'Модулот сè уште е заклучен.', lessons_first: 'Прво прочитајте ги сите лекции од модулот.', too_many: 'Премногу обиди. Обидете се повторно за еден час.', not_complete: 'Патеката сè уште не е завршена.', forbidden: 'Немате дозвола за ова.', practice: 'Во вежбалната компанија нема покани.', member: 'Изберете активен член.', generic: 'Не успеа. Обидете се повторно.' } as Record<string, string>,
};
export type AcademyCopy = typeof mk;

const en: AcademyCopy = {
  title: 'Academy', lead: 'Training for your role: short lessons, a test for each module and a certificate at the end.',
  myPaths: 'My paths', yours: 'For your role', assigned: 'Assigned', due: 'Due {d}', overdue: 'Overdue since {d}',
  progress: '{read} of {total} lessons', minutesLeft: '~{m} min left', start: 'Start', resume: 'Continue', review: 'Review', done: 'Completed',
  certificate: 'Certificate', getCertificate: 'Get certificate', viewCertificate: 'View certificate',
  module: 'Module {n}', locked: 'Unlocks when you finish the previous module.', lessons: 'Lessons', read: 'Read',
  test: 'Test', testLead: '{n} questions · {p}% to pass', testLockedLessons: 'Read all lessons of the module first.',
  testPassed: 'Passed ({s}/{t})', testBest: 'Best: {s}/{t}', takeTest: 'Start test', retake: 'Try again',
  markRead: 'Mark as read', next: 'Next lesson', back: 'Back to the path', toTest: 'Go to the test', readDone: 'Read ✓',
  submit: 'Submit', answerAll: 'Answer every question.', resultPass: 'Passed: {s} of {t} correct.', resultFail: 'Not passed: {s} of {t} correct. {p}% is needed. Read the lessons again and try once more.',
  right: 'Correct', wrong: 'Wrong', backToPath: 'Back to the path',
  team: 'Team', teamLead: 'Members’ progress on their role’s path and assigned paths.', member: 'Member', path: 'Path', noPath: '—',
  assign: 'Assign a path', assignTitle: 'Assign training', person: 'Member', dueOpt: 'Due date (optional)', assignBtn: 'Assign', unassign: 'Remove',
  assignedOk: 'The path is assigned; the member was notified.', unassignedOk: 'The assignment was removed.',
  certTitle: 'Certificate of completed training', certLine: 'completed the path', certAt: 'at', certIssued: 'Issued', certNo: 'Number', print: 'Print / PDF',
  practice: 'Exercises', practiceLead: 'Practise in a practice company with made-up data: one plant, two faults and one work order assigned to you. Your real company stays untouched.',
  practiceCreate: 'Create a practice company', practiceOpen: 'Open the practice company', practiceDelete: 'Delete the practice company', practiceNote: 'Only you see it; it deletes itself after 30 days.',
  practiceOk: 'The practice company is ready.', practiceDeleted: 'The practice company was deleted.', exercisesDone: 'You finished every exercise.', doIt: 'Do it',
  ex: {
    plant: ['Add a plant', 'Add a new plant with a code and a name.'],
    report: ['Report a fault', 'Report a fault on any position of “Practice East”.'],
    wo_from_fault: ['Create a work order from a fault', 'Open the INV02 fault and create a work order from it.'],
    start: ['Start a work order', 'In your work orders, start the cleaning work order.'],
    complete: ['Complete a work order', 'Describe what was done (at least 10 words) and complete the work order.'],
    close: ['Close a completed work order', 'Check the completed work order and close it.'],
  },
  err: { locked: 'The module is still locked.', lessons_first: 'Read all lessons of the module first.', too_many: 'Too many attempts. Try again in an hour.', not_complete: 'The path is not complete yet.', forbidden: 'You do not have permission for this.', practice: 'A practice company has no invitations.', member: 'Choose an active member.', generic: 'That did not work. Try again.' },
};
export const academyCopy = (lang: Lang) => (lang === 'en' ? en : mk);
