'use server';
// Saves one chunk of already-validated rows. The database re-validates and writes the chunk in one transaction;
// re-sending a chunk is safe (the import functions are idempotent).
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { UUID } from '@/lib/equipment';

export type ChunkResult = { ok: true; rows: number; created: number; updated?: number; existing?: number; installed?: number } | { ok: false; error: string; row?: number };

export async function importChunk(orgId: string, plantId: string, kind: 'structure' | 'units', rows: Record<string, unknown>[], firstRow: number): Promise<ChunkResult> {
  if (!UUID.test(orgId) || !UUID.test(plantId) || !Array.isArray(rows) || rows.length > 2000) return { ok: false, error: 'generic' };
  const supabase = await createClient();
  const fn = kind === 'structure' ? 'import_structure' : 'import_units';
  const { data, error } = await supabase.rpc(fn as 'import_structure', { p_plant: plantId, p_rows: rows as never });
  if (error) {
    const m = /import_row:(\d+):(\w+)/.exec(error.message ?? '');
    if (m) return { ok: false, error: m[2], row: firstRow + Number(m[1]) - 1 };
    return { ok: false, error: error.code === '42501' ? 'forbidden' : error.code === '23505' ? 'duplicate' : 'generic' };
  }
  revalidatePath(`/app/${orgId}/plants/${plantId}`);
  return { ok: true, ...(data as { rows: number; created: number }) };
}
