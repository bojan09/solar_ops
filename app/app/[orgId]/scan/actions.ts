'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Typed code → unit (serial or asset tag) or position (code). Exact match, case-insensitive.
export async function lookupCode(fd: FormData) {
  const orgId = String(fd.get('orgId') ?? ''); const code = String(fd.get('code') ?? '').trim();
  if (!code) redirect(`/app/${orgId}/scan`);
  const supabase = await createClient();
  const safe = code.replace(/[%_,()]/g, '');
  const { data: units } = await supabase.from('equipment').select('id').eq('org_id', orgId).or(`serial.ilike.${safe},asset_code.ilike.${safe}`).limit(2);
  if (units?.length === 1) redirect(`/app/${orgId}/equipment/${units[0].id}`);
  const { data: pos } = await supabase.from('positions').select('id').eq('org_id', orgId).eq('code', safe.toUpperCase()).limit(2);
  if (pos?.length === 1) redirect(`/app/${orgId}/positions/${pos[0].id}`);
  if ((units?.length ?? 0) > 1) redirect(`/app/${orgId}/equipment?q=${encodeURIComponent(code)}`);
  redirect(`/app/${orgId}/scan?nf=${encodeURIComponent(code)}`);
}
