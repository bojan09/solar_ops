'use server';
// Academy actions: every rule (who may take a path, order, grading, certificates, assignments) is enforced by the
// database functions; these only call them and send the person to the next screen.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

const err = (e: { code?: string; message?: string }) => (e.code === '42501' ? 'forbidden'
  : ['locked', 'lessons_first', 'too_many', 'not_complete', 'member'].find((k) => e.message?.includes(k)) ?? 'generic');
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '');

export async function markRead(fd: FormData) {
  const orgId = s(fd, 'orgId'); const pathId = s(fd, 'pathId'); const lesson = s(fd, 'lessonId'); const next = s(fd, 'next');
  const supabase = await createClient();
  const { error } = await supabase.rpc('academy_mark_read', { p_org: orgId, p_lesson: lesson });
  const base = `/app/${orgId}/academy/${pathId}`;
  if (error) redirect(`${base}?e=${err(error)}`);
  revalidatePath(base);
  redirect(next.startsWith(base) ? next : base);
}

export async function submitTest(fd: FormData) {
  const orgId = s(fd, 'orgId'); const pathId = s(fd, 'pathId'); const moduleId = s(fd, 'moduleId'); const n = Number(s(fd, 'n')) || 0;
  const answers = Array.from({ length: n }, (_, i) => { const v = fd.get(`q${i}`); return v === null ? -1 : Number(v); });
  const base = `/app/${orgId}/academy/${pathId}`;
  if (answers.some((a) => a < 0)) redirect(`${base}/test/${moduleId}?e=answer`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('academy_submit_quiz', { p_org: orgId, p_module: moduleId, p_answers: answers });
  if (error) redirect(`${base}/test/${moduleId}?e=${err(error)}`);
  const r = data as { score: number; total: number; passed: boolean; right: boolean[] };
  revalidatePath(base);
  // Show the result with which answers were right (the right options themselves are never sent).
  const q = new URLSearchParams({ s: String(r.score), t: String(r.total), p: r.passed ? '1' : '0', w: r.right.map((x) => (x ? '1' : '0')).join(''), a: answers.join('.') });
  redirect(`${base}/test/${moduleId}?${q}`);
}

export async function issueCertificate(fd: FormData) {
  const orgId = s(fd, 'orgId'); const pathId = s(fd, 'pathId');
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('academy_issue_certificate', { p_org: orgId, p_path: pathId });
  if (error) redirect(`/app/${orgId}/academy/${pathId}?e=${err(error)}`);
  redirect(`/app/${orgId}/academy/certificate/${data}`);
}

export async function assignPath(fd: FormData) {
  const orgId = s(fd, 'orgId'); const due = s(fd, 'due');
  const supabase = await createClient();
  const { error } = await supabase.rpc('academy_assign', { p_org: orgId, p_user: s(fd, 'userId'), p_path: s(fd, 'pathId'), p_due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null });
  redirect(`/app/${orgId}/academy?${error ? `e=${err(error)}` : 'ok=assigned'}#team`);
}

export async function unassignPath(fd: FormData) {
  const orgId = s(fd, 'orgId');
  const supabase = await createClient();
  const { error } = await supabase.rpc('academy_unassign', { p_org: orgId, p_user: s(fd, 'userId'), p_path: s(fd, 'pathId') });
  redirect(`/app/${orgId}/academy?${error ? `e=${err(error)}` : 'ok=unassigned'}#team`);
}

export async function practiceStart(fd: FormData) {
  const orgId = s(fd, 'orgId'); const lang = s(fd, 'lang') === 'en' ? 'en' : 'mk';
  const supabase = await createClient();
  const { error } = await supabase.rpc('practice_start', { p_lang: lang });
  redirect(`/app/${orgId}/academy?${error ? `e=${err(error)}` : 'ok=practice'}#practice`);
}

export async function practiceDelete(fd: FormData) {
  const orgId = s(fd, 'orgId');
  const supabase = await createClient();
  const { data: own } = await supabase.from('organizations').select('practice').eq('id', orgId).maybeSingle();
  const { error } = await supabase.rpc('practice_delete');
  // Deleting the practice company from inside it: go back to the company picker.
  if (!error && own?.practice) redirect('/app?academy=1');
  redirect(`/app/${orgId}/academy?${error ? `e=${err(error)}` : 'ok=practice_deleted'}#practice`);
}
