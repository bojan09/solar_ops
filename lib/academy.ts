// Academy data: structure and questions are global; progress is per company and person (RLS: own rows, Owners see
// the company's). The rules (order, grading, certificates) live in the database; this file only computes what to show.
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { Role } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';
import { isSlug, docOf } from '@/lib/help';

type Row<T> = T[];
export type Lesson = { id: string; slug: string; title: string; minutes: number; done: boolean };
export type Mod = { id: string; title: string; passPct: number; lessons: Lesson[]; read: number; passed: boolean; best: { score: number; total: number } | null; open: boolean; done: boolean };
export type PathView = {
  id: string; role: Role; title: string; summary: string; modules: Mod[]; lessons: number; read: number; pct: number; minutesLeft: number;
  done: boolean; certificate: { id: string; number: string; issuedAt: string } | null; due: string | null; mine: boolean; assigned: boolean;
};

const structure = cache(async () => {
  const supabase = await createClient();
  const [{ data: paths }, { data: modules }, { data: lessons }] = await Promise.all([
    supabase.from('academy_paths').select('*').order('sort'),
    supabase.from('academy_modules').select('*').order('sort'),
    supabase.from('academy_lessons').select('*').order('sort'),
  ]);
  return { paths: paths ?? [], modules: modules ?? [], lessons: lessons ?? [] };
});

type Progress = { lessons: Set<string>; attempts: Row<{ module_id: string; score: number; total: number; passed: boolean }>; certs: Row<{ id: string; number: string; path_id: string; issued_at: string }>; assigns: Row<{ path_id: string; due_date: string | null }> };

function build(s: Awaited<ReturnType<typeof structure>>, p: Progress, role: Role, lang: Lang): PathView[] {
  const en = lang === 'en';
  return s.paths.map((path) => {
    let prevDone = true;
    const modules: Mod[] = s.modules.filter((m) => m.path_id === path.id).map((m) => {
      const lessons = s.lessons.filter((l) => l.module_id === m.id).map((l) => ({
        id: l.id, slug: l.help_slug, minutes: l.minutes, done: p.lessons.has(l.id),
        title: isSlug(l.help_slug) ? docOf(l.help_slug, lang).title : l.help_slug,
      }));
      const tries = p.attempts.filter((a) => a.module_id === m.id);
      const best = tries.length ? tries.reduce((b, a) => (a.score / a.total > b.score / b.total ? a : b)) : null;
      const read = lessons.filter((l) => l.done).length;
      const passed = tries.some((a) => a.passed);
      const done = read === lessons.length && passed;
      const open = prevDone;
      prevDone = prevDone && done;
      return { id: m.id, title: en ? m.title_en : m.title_mk, passPct: m.pass_pct, lessons, read, passed, best: best ? { score: best.score, total: best.total } : null, open, done };
    });
    const all = modules.flatMap((m) => m.lessons);
    const read = all.filter((l) => l.done).length;
    const steps = all.length + modules.length; // lessons + tests
    const doneSteps = read + modules.filter((m) => m.passed).length;
    const cert = p.certs.find((c) => c.path_id === path.id);
    const assign = p.assigns.find((a) => a.path_id === path.id);
    return {
      id: path.id, role: path.role, title: en ? path.title_en : path.title_mk, summary: en ? path.summary_en : path.summary_mk, modules,
      lessons: all.length, read, pct: steps ? Math.round((doneSteps / steps) * 100) : 0,
      minutesLeft: all.filter((l) => !l.done).reduce((a, l) => a + l.minutes, 0),
      done: modules.length > 0 && modules.every((m) => m.done),
      certificate: cert ? { id: cert.id, number: cert.number, issuedAt: cert.issued_at } : null,
      due: assign?.due_date ?? null, mine: path.role === role, assigned: !!assign,
    };
  });
}

// The signed-in person's paths: their role's path, assigned paths, and (for Owners) every path.
export async function myAcademy(orgId: string, userId: string, role: Role, lang: Lang) {
  const supabase = await createClient();
  const [s, { data: prog }, { data: att }, { data: certs }, { data: assigns }] = await Promise.all([
    structure(),
    supabase.from('academy_progress').select('lesson_id').eq('org_id', orgId).eq('user_id', userId),
    supabase.from('academy_attempts').select('module_id, score, total, passed').eq('org_id', orgId).eq('user_id', userId),
    supabase.from('academy_certificates').select('id, number, path_id, issued_at').eq('org_id', orgId).eq('user_id', userId),
    supabase.from('academy_assignments').select('path_id, due_date').eq('org_id', orgId).eq('user_id', userId),
  ]);
  const views = build(s, { lessons: new Set((prog ?? []).map((r) => r.lesson_id)), attempts: att ?? [], certs: certs ?? [], assigns: assigns ?? [] }, role, lang);
  return views.filter((v) => role === 'owner' || v.mine || v.assigned).sort((a, b) => Number(b.mine) - Number(a.mine) || Number(b.assigned) - Number(a.assigned));
}

// Owner: every active member's progress on their role's path and on assigned paths.
export async function teamAcademy(orgId: string, lang: Lang, members: { userId: string; role: Role; name: string }[]) {
  const supabase = await createClient();
  const [s, { data: prog }, { data: att }, { data: certs }, { data: assigns }] = await Promise.all([
    structure(),
    supabase.from('academy_progress').select('user_id, lesson_id').eq('org_id', orgId),
    supabase.from('academy_attempts').select('user_id, module_id, score, total, passed').eq('org_id', orgId),
    supabase.from('academy_certificates').select('id, number, user_id, path_id, issued_at').eq('org_id', orgId),
    supabase.from('academy_assignments').select('user_id, path_id, due_date').eq('org_id', orgId),
  ]);
  return members.map((m) => {
    const p: Progress = {
      lessons: new Set((prog ?? []).filter((r) => r.user_id === m.userId).map((r) => r.lesson_id)),
      attempts: (att ?? []).filter((r) => r.user_id === m.userId), certs: (certs ?? []).filter((r) => r.user_id === m.userId),
      assigns: (assigns ?? []).filter((r) => r.user_id === m.userId),
    };
    const paths = build(s, p, m.role, lang).filter((v) => v.mine || v.assigned);
    return { ...m, paths };
  });
}

export async function academyPaths(lang: Lang) {
  const s = await structure();
  return s.paths.map((p) => ({ id: p.id, title: lang === 'en' ? p.title_en : p.title_mk }));
}

export async function questionsOf(moduleId: string, lang: Lang) {
  const supabase = await createClient();
  const { data } = await supabase.from('academy_questions').select('id, sort, q_mk, q_en, options_mk, options_en').eq('module_id', moduleId).order('sort');
  return (data ?? []).map((q) => ({ id: q.id, q: lang === 'en' ? q.q_en : q.q_mk, options: lang === 'en' ? q.options_en : q.options_mk }));
}

export async function certificateIn(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('academy_certificates').select('id, number, user_id, path_id, issued_at').eq('org_id', orgId).eq('id', id).maybeSingle();
  return data;
}

// One of the signed-in person's paths (null when it is not theirs to take: not their role's, not assigned).
export async function myPath(orgId: string, userId: string, role: Role, lang: Lang, pathId: string) {
  return (await myAcademy(orgId, userId, role, lang)).find((p) => p.id === pathId) ?? null;
}

// Where a lesson sits in its path: its module, and the next step (next lesson, or the module's test).
export function lessonPlace(p: PathView, lessonId: string) {
  const mi = p.modules.findIndex((m) => m.lessons.some((l) => l.id === lessonId));
  if (mi < 0) return null;
  const mod = p.modules[mi];
  const li = mod.lessons.findIndex((l) => l.id === lessonId);
  return { mod, n: mi + 1, lesson: mod.lessons[li], index: li, prev: mod.lessons[li - 1] ?? null, next: mod.lessons[li + 1] ?? null };
}

// Hands-on exercises in the person's practice company, checked by the database. Viewers have none (they do not
// change data in their real company either).
export const EXERCISES: Record<Role, string[]> = {
  owner: ['plant', 'report', 'wo_from_fault', 'start', 'complete', 'close'],
  technician: ['report', 'start', 'complete'],
  viewer: [],
};
export const EXERCISE_PATH: Record<string, string> = {
  plant: '/plants/new', report: '/faults?report=1', wo_from_fault: '/faults', start: '/work-orders?f=mine', complete: '/work-orders?f=mine', close: '/work-orders',
};

export async function practiceStatus() {
  const supabase = await createClient();
  const { data } = await supabase.rpc('practice_status');
  return (data ?? null) as { org: string; created_at: string; done: Record<string, boolean> } | null;
}
