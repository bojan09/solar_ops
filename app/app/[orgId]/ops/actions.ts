'use server';
// Operations writes: thin wrappers over the role-checked database functions. Errors come back as ?oe=<key>.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { UUID } from '@/lib/equipment';
import { MIN_COMPLETION_WORDS, wordCount } from '@/lib/words';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const KNOWN = ['forbidden', 'transition', 'completion_note', 'assignee', 'fault_state', 'not_found', 'tariff'];
const key = (e: { message?: string; code?: string } | null) => (e?.code === '42501' ? 'forbidden' : KNOWN.find((k) => e?.message?.includes(k)) ?? 'generic');
const back = (fd: FormData, fallback: string) => { const r = s(fd, 'back'); return r.startsWith('/app/') ? r.split('#')[0].replace(/[?&](ook|oe)=[^&]*/g, '') : fallback; };
const go = (url: string, q: string): never => redirect(`${url}${url.includes('?') ? '&' : '?'}${q}`);
const done = (orgId: string, url: string, ok: string): never => { revalidatePath(`/app/${orgId}`, 'layout'); return go(url, `ook=${ok}`); };

async function positionByCode(plantId: string, code: string) {
  if (!code) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('positions').select('id').eq('plant_id', plantId).eq('code', code.toUpperCase()).maybeSingle();
  return data?.id ?? 'missing';
}

export async function reportFault(fd: FormData) {
  const orgId = s(fd, 'orgId'); const plantId = s(fd, 'plantId');
  const url = back(fd, `/app/${orgId}/faults`);
  if (!UUID.test(plantId)) go(url, 'oe=not_found');
  const title = s(fd, 'title');
  if (title.length < 3 || title.length > 160) go(url, 'oe=title');
  const pos = UUID.test(s(fd, 'positionId')) ? s(fd, 'positionId') : await positionByCode(plantId, s(fd, 'position'));
  if (pos === 'missing') go(url, 'oe=position');
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('report_fault', { p_plant: plantId, p_position: pos, p_title: title, p_description: s(fd, 'description').slice(0, 4000) || null, p_severity: s(fd, 'severity') || 'major' });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, s(fd, 'stay') ? url : `/app/${orgId}/faults/${data}`, 'reported');
}

export async function setFaultStatus(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'faultId');
  const url = `/app/${orgId}/faults/${id}`;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_fault_status', { p_fault: id, p_status: s(fd, 'status'), p_note: s(fd, 'note') || null });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, url, 'updated');
}

export async function createWorkOrder(fd: FormData) {
  const orgId = s(fd, 'orgId'); const plantId = s(fd, 'plantId');
  const url = back(fd, `/app/${orgId}/work-orders`);
  if (!UUID.test(plantId)) go(url, 'oe=not_found');
  const title = s(fd, 'title');
  if (title.length < 3 || title.length > 160) go(url, 'oe=title');
  const pos = UUID.test(s(fd, 'positionId')) ? s(fd, 'positionId') : await positionByCode(plantId, s(fd, 'position'));
  if (pos === 'missing') go(url, 'oe=position');
  const faults = fd.getAll('faultIds').map(String).filter((x) => UUID.test(x));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_work_order', {
    p_plant: plantId, p_position: pos, p_title: title, p_description: s(fd, 'description').slice(0, 4000) || null, p_type: s(fd, 'type') || 'corrective',
    p_priority: s(fd, 'priority') || null, p_assignee: UUID.test(s(fd, 'assignee')) ? s(fd, 'assignee') : null,
    p_due: /^\d{4}-\d{2}-\d{2}$/.test(s(fd, 'due')) ? s(fd, 'due') : null, p_faults: faults.length ? faults : null,
  });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, `/app/${orgId}/work-orders/${data}`, 'created');
}

export async function woTransition(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'woId');
  const url = back(fd, `/app/${orgId}/work-orders/${id}`);
  if (s(fd, 'to') === 'completed' && wordCount(s(fd, 'note')) < MIN_COMPLETION_WORDS) go(url, 'oe=completion_note');
  const supabase = await createClient();
  const { error } = await supabase.rpc('wo_transition', { p_wo: id, p_to: s(fd, 'to'), p_note: s(fd, 'note').slice(0, 4000) || null });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, url, 'updated');
}

export async function woAssign(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'woId');
  const url = `/app/${orgId}/work-orders/${id}`;
  const supabase = await createClient();
  const { error } = await supabase.rpc('wo_assign', { p_wo: id, p_assignee: UUID.test(s(fd, 'assignee')) ? s(fd, 'assignee') : null,
    p_due: /^\d{4}-\d{2}-\d{2}$/.test(s(fd, 'due')) ? s(fd, 'due') : null, p_priority: s(fd, 'priority') || null });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, url, 'updated');
}

export async function woComment(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'woId');
  const url = `/app/${orgId}/work-orders/${id}`;
  const note = s(fd, 'note');
  if (!note) go(url, 'oe=generic');
  const supabase = await createClient();
  const { error } = await supabase.rpc('wo_comment', { p_wo: id, p_note: note.slice(0, 4000) });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, url, 'commented');
}

export async function updateSettings(fd: FormData) {
  const orgId = s(fd, 'orgId');
  const url = `/app/${orgId}/settings`;
  const n = (k: string) => Number(s(fd, k).replace(/\s/g, '').replace(',', '.'));
  const tariff = n('tariff'); const t = { medium: n('medium'), high: n('high'), critical: n('critical') };
  if (![tariff, t.medium, t.high, t.critical].every((x) => Number.isFinite(x) && x >= 0) || !(t.medium <= t.high && t.high <= t.critical)) go(url, 'oe=tariff');
  const supabase = await createClient();
  const { error } = await supabase.rpc('update_settings', { p_org: orgId, p_tariff: tariff, p_thresholds: t });
  if (error) go(url, `oe=${key(error)}`);
  done(orgId, url, 'updated');
}
