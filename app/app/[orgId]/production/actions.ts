'use server';
// Production writes: thin wrappers over the role-checked database functions (import_production, delete_production,
// set_yield_table). Form actions answer with ?pk=<done> or ?pe=<error>; the import chunk returns a result object.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { UUID } from '@/lib/equipment';
import { parseNumber } from '@/lib/production';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const KNOWN = ['too_high', 'import_size', 'yield_table', 'not_found'];
const key = (e: { message?: string; code?: string } | null) => (e?.code === '42501' ? 'forbidden' : KNOWN.find((k) => e?.message?.includes(k)) ?? 'generic');
const back = (fd: FormData, orgId: string, fallback: string) => { const r = s(fd, 'back'); return r.startsWith(`/app/${orgId}/`) ? r.split('#')[0].replace(/[?&](pk|pe)=[^&]*/g, '') : fallback; };
const go = (url: string, q: string): never => redirect(`${url}${url.includes('?') ? '&' : '?'}${q}`);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export type ProdChunkResult = { ok: true; rows: number; created: number; updated: number } | { ok: false; error: string; row?: number };

export async function importProductionChunk(orgId: string, plantId: string, source: string, rows: { day: string; kwh: number }[]): Promise<ProdChunkResult> {
  if (!UUID.test(orgId) || !UUID.test(plantId) || !['fusionsolar', 'sma', 'file'].includes(source) || !Array.isArray(rows) || rows.length > 2000) return { ok: false, error: 'generic' };
  const clean = rows.map((r) => ({ day: String(r.day).slice(0, 10), kwh: Number(r.kwh) }));
  if (clean.some((r) => !DAY.test(r.day) || !Number.isFinite(r.kwh))) return { ok: false, error: 'value' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('import_production', { p_plant: plantId, p_source: source, p_rows: clean });
  if (error) {
    const m = /import_row:(\d+):(\w+)/.exec(error.message ?? '');
    if (m) return { ok: false, error: m[2], row: Number(m[1]) };
    return { ok: false, error: key(error) };
  }
  revalidatePath(`/app/${orgId}`, 'layout');
  return { ok: true, ...data };
}

export async function saveDay(fd: FormData) {
  const orgId = s(fd, 'orgId'); const plantId = s(fd, 'plantId');
  const url = back(fd, orgId, `/app/${orgId}/production`);
  const kwh = parseNumber(s(fd, 'kwh'));
  if (!UUID.test(plantId) || !DAY.test(s(fd, 'day'))) go(url, 'pe=day');
  if (kwh === null || kwh < 0) go(url, 'pe=kwh');
  const supabase = await createClient();
  const { error } = await supabase.rpc('import_production', { p_plant: plantId, p_source: 'manual', p_rows: [{ day: s(fd, 'day'), kwh: kwh! }] });
  if (error) { const m = /import_row:\d+:(\w+)/.exec(error.message ?? ''); go(url, `pe=${m ? m[1] : key(error)}`); }
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'pk=saved');
}

export async function deleteDay(fd: FormData) {
  const orgId = s(fd, 'orgId'); const plantId = s(fd, 'plantId');
  const url = back(fd, orgId, `/app/${orgId}/production`);
  if (!UUID.test(plantId) || !DAY.test(s(fd, 'day'))) go(url, 'pe=not_found');
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_production', { p_plant: plantId, p_day: s(fd, 'day') });
  if (error) go(url, `pe=${key(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'pk=removed');
}

export async function setYieldTable(fd: FormData) {
  const orgId = s(fd, 'orgId');
  const url = `/app/${orgId}/settings`;
  const values = Array.from({ length: 12 }, (_, i) => parseNumber(s(fd, `y${i}`)));
  if (values.some((v) => v === null || v < 0 || v > 12)) go(url, 'oe=yield_table');
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_yield_table', { p_org: orgId, p_values: values as number[] });
  if (error) go(url, `oe=${key(error)}`);
  revalidatePath(`/app/${orgId}`, 'layout');
  go(url, 'ook=updated');
}
