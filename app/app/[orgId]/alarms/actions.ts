'use server';
// Alarm writes: thin wrappers over the role-checked database functions (import_alarms, review_alarm, assign_alarm,
// set_alarm_auto_fault). Form actions answer with ?ak=<done> or ?ae=<error>; the import chunk returns a result object.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { UUID } from '@/lib/equipment';
import { ALARM_SEVERITIES, type AlarmSource } from '@/lib/alarms';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const KNOWN = ['transition', 'alarm_unmatched', 'reason_required', 'not_found', 'import_size', 'levels'];
const key = (e: { message?: string; code?: string } | null) => (e?.code === '42501' ? 'forbidden' : KNOWN.find((k) => e?.message?.includes(k)) ?? 'generic');
const back = (fd: FormData, orgId: string) => { const r = s(fd, 'back'); return r.startsWith(`/app/${orgId}/`) ? r.split('#')[0].replace(/[?&](ak|ae)=[^&]*/g, '') : `/app/${orgId}/alarms`; };
const go = (url: string, q: string): never => redirect(`${url}${url.includes('?') ? '&' : '?'}${q}`);

export type AlarmChunkResult = { ok: true; rows: number; created: number; faults: number; linked: number; review: number; duplicates: number; cleared: number; unmatched: number } | { ok: false; error: string; row?: number };

export async function importAlarmChunk(orgId: string, plantId: string, source: AlarmSource, fileName: string, rows: Record<string, string>[]): Promise<AlarmChunkResult> {
  if (!UUID.test(orgId) || !UUID.test(plantId) || !['fusionsolar', 'sma', 'file'].includes(source) || !Array.isArray(rows) || rows.length > 2000) return { ok: false, error: 'generic' };
  const clean = rows.map((r) => ({
    occurred_at: String(r.occurred_at ?? ''), cleared_at: String(r.cleared_at ?? ''), serial: String(r.serial ?? '').slice(0, 80), device: String(r.device ?? '').slice(0, 120),
    code: String(r.code ?? '').slice(0, 40), name: String(r.name ?? '').slice(0, 200), severity: (ALARM_SEVERITIES as readonly string[]).includes(r.severity) ? r.severity : 'warning',
  }));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('import_alarms', { p_plant: plantId, p_source: source, p_file: String(fileName).slice(0, 200), p_rows: clean });
  if (error) {
    const m = /import_row:(\d+):(\w+)/.exec(error.message ?? '');
    if (m) return { ok: false, error: m[2], row: Number(m[1]) };
    return { ok: false, error: key(error) };
  }
  revalidatePath(`/app/${orgId}`, 'layout');
  return { ok: true, ...(data as Omit<Extract<AlarmChunkResult, { ok: true }>, 'ok'>) };
}

export async function reviewAlarm(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'alarmId'); const decision = s(fd, 'decision');
  const url = back(fd, orgId);
  if (!UUID.test(id) || !['fault', 'dismiss'].includes(decision)) go(url, 'ae=not_found');
  const supabase = await createClient();
  const { error } = await supabase.rpc('review_alarm', { p_alarm: id, p_decision: decision, p_reason: s(fd, 'reason').slice(0, 300) || null });
  if (error) go(url, `ae=${key(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, `ak=${decision === 'fault' ? 'fault' : 'dismissed'}`);
}

export async function assignAlarm(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'alarmId'); const pos = s(fd, 'positionId');
  const url = back(fd, orgId);
  if (!UUID.test(id) || !UUID.test(pos)) go(url, 'ae=not_found');
  const supabase = await createClient();
  const { error } = await supabase.rpc('assign_alarm', { p_alarm: id, p_position: pos });
  if (error) go(url, `ae=${key(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'ak=assigned');
}

export async function setAutoFault(fd: FormData) {
  const orgId = s(fd, 'orgId');
  const url = `/app/${orgId}/settings`;
  const levels = fd.getAll('levels').map(String).filter((l) => (ALARM_SEVERITIES as readonly string[]).includes(l));
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_alarm_auto_fault', { p_org: orgId, p_levels: levels });
  if (error) go(url, `oe=${key(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'ook=updated');
}
