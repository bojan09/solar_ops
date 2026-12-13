'use server';
// Structure, catalogue and equipment writes. RLS (Owner only) and constraints in the database are the authority;
// these actions validate for friendly messages and send the person back with ?ok=… or ?error=….
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { errKey, POSITION_CODE, readSpecs, UUID } from '@/lib/equipment';
import type { FieldDef, PositionRow } from '@/lib/database.types';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const back = (fd: FormData, fallback: string) => { const r = s(fd, 'back'); return r.startsWith('/app/') ? r.split('#')[0] : fallback; };
const withQ = (url: string, q: Record<string, string>) => `${url}${url.includes('?') ? '&' : '?'}${new URLSearchParams(q)}`;
const int = (v: string, d: number) => { const n = Number(v); return Number.isInteger(n) ? n : d; };
const num = (v: string) => { if (!v) return null; const n = Number(v.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : NaN; };
function done(orgId: string, url: string, q: Record<string, string>): never {
  revalidatePath(`/app/${orgId}`, 'layout');
  redirect(withQ(url, q));
}

export async function generateStructure(fd: FormData) {
  const orgId = s(fd, 'orgId'); const plantId = s(fd, 'plantId');
  const url = `/app/${orgId}/plants/${plantId}`;
  if (!UUID.test(orgId) || !UUID.test(plantId)) redirect(`/app/${orgId}/plants`);
  const model = s(fd, 'module_model');
  const kwp = num(s(fd, 'inverter_kwp'));
  if (Number.isNaN(kwp)) redirect(withQ(url, { e: 'number' }) + '#structure');
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('generate_structure', {
    p_plant: plantId, p_blocks: int(s(fd, 'blocks'), 0), p_inverters: int(s(fd, 'inverters'), 1), p_mppts: int(s(fd, 'mppts'), 0),
    p_strings: int(s(fd, 'strings'), 1), p_modules: int(s(fd, 'modules'), 20), p_inverter_kwp: kwp ?? undefined, p_module_model: UUID.test(model) ? model : undefined,
  });
  if (error) redirect(withQ(url, { e: error.code === '23505' ? 'exists' : errKey(error) }) + '#structure');
  done(orgId, url, { generated: String(data) });
}

export async function addPosition(fd: FormData) {
  const orgId = s(fd, 'orgId'); const plantId = s(fd, 'plantId');
  const url = back(fd, `/app/${orgId}/plants/${plantId}`);
  const kind = s(fd, 'kind'); const parent = s(fd, 'parent_id'); const code = s(fd, 'code').toUpperCase();
  if (!UUID.test(orgId) || !UUID.test(plantId) || !['block', 'inverter', 'mppt', 'string', 'module', 'device'].includes(kind)) redirect(withQ(url, { e: 'generic' }));
  if (!POSITION_CODE.test(code)) redirect(withQ(url, { e: 'code' }));
  const kwp = num(s(fd, 'dc_kwp'));
  const mc = s(fd, 'module_count');
  if (Number.isNaN(kwp)) redirect(withQ(url, { e: 'number' }));
  const supabase = await createClient();
  const { error } = await supabase.from('positions').insert({
    org_id: orgId, plant_id: plantId, kind, code, parent_id: UUID.test(parent) ? parent : null, name: s(fd, 'name').slice(0, 120) || null,
    type_id: kind === 'device' && UUID.test(s(fd, 'type_id')) ? s(fd, 'type_id') : null,
    dc_kwp: kind === 'inverter' ? kwp : null, module_count: kind === 'string' && mc ? int(mc, 0) || null : null,
    design_model_id: kind === 'string' && UUID.test(s(fd, 'design_model_id')) ? s(fd, 'design_model_id') : null,
  });
  if (error) redirect(withQ(url, { e: errKey(error) }));
  done(orgId, url, { ok: 'created' });
}

export async function updatePosition(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'positionId');
  const url = `/app/${orgId}/positions/${id}`;
  if (!UUID.test(orgId) || !UUID.test(id)) redirect(`/app/${orgId}/plants`);
  const code = s(fd, 'code').toUpperCase();
  if (!POSITION_CODE.test(code)) redirect(withQ(url, { e: 'code' }));
  const kwp = num(s(fd, 'dc_kwp'));
  if (Number.isNaN(kwp)) redirect(withQ(url, { e: 'number' }));
  const mc = s(fd, 'module_count');
  const patch: Partial<PositionRow> = { code, name: s(fd, 'name').slice(0, 120) || null, notes: s(fd, 'notes').slice(0, 2000) || null };
  if (fd.has('dc_kwp')) patch.dc_kwp = kwp;
  if (fd.has('module_count')) patch.module_count = mc ? int(mc, 0) || null : null;
  if (fd.has('design_model_id')) patch.design_model_id = UUID.test(s(fd, 'design_model_id')) ? s(fd, 'design_model_id') : null;
  if (fd.has('decommission')) patch.decommissioned_at = s(fd, 'decommission') === '1' ? new Date().toISOString() : null;
  const supabase = await createClient();
  const { data, error } = await supabase.from('positions').update(patch).eq('id', id).eq('org_id', orgId).select('id');
  if (error) redirect(withQ(url, { e: errKey(error) }));
  if (!data?.length) redirect(withQ(url, { e: 'forbidden' }));
  done(orgId, url, { ok: 'saved' });
}

export async function deletePosition(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'positionId'); const plantId = s(fd, 'plantId');
  const url = `/app/${orgId}/positions/${id}`;
  const supabase = await createClient();
  const { data, error } = await supabase.from('positions').delete().eq('id', id).eq('org_id', orgId).select('id');
  if (error) redirect(withQ(url, { e: errKey(error) }));
  if (!data?.length) redirect(withQ(url, { e: 'forbidden' }));
  done(orgId, `/app/${orgId}/plants/${plantId}`, { ok: 'saved' });
}

export async function createModel(fd: FormData) {
  const orgId = s(fd, 'orgId'); const typeId = s(fd, 'type_id');
  const url = back(fd, `/app/${orgId}/catalog`);
  if (!UUID.test(orgId) || !UUID.test(typeId)) redirect(withQ(url, { e: 'model' }));
  const manufacturer = s(fd, 'manufacturer').slice(0, 80); const model = s(fd, 'model').slice(0, 120);
  if (!manufacturer || !model) redirect(withQ(url, { e: 'required' }));
  const supabase = await createClient();
  const { data: type } = await supabase.from('equipment_types').select('fields').eq('id', typeId).maybeSingle();
  if (!type) redirect(withQ(url, { e: 'model' }));
  const { specs, error: specErr } = readSpecs(fd, type.fields as FieldDef[], 'model');
  if (specErr) redirect(withQ(url, { e: specErr }));
  const wy = num(s(fd, 'warranty_years'));
  if (Number.isNaN(wy)) redirect(withQ(url, { e: 'number' }));
  const { error } = await supabase.from('equipment_models').insert({ org_id: orgId, type_id: typeId, manufacturer, model, specs, warranty_years: wy });
  if (error) redirect(withQ(url, { e: errKey(error) }));
  done(orgId, url, { ok: 'created' });
}

export async function deleteModel(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'modelId');
  const url = `/app/${orgId}/catalog`;
  const supabase = await createClient();
  const { error } = await supabase.from('equipment_models').delete().eq('id', id).eq('org_id', orgId);
  if (error) redirect(withQ(url, { e: errKey(error) }));
  done(orgId, url, { ok: 'saved' });
}

// New unit; when positionId is given it is installed there right away (one form on the position page).
export async function createUnit(fd: FormData) {
  const orgId = s(fd, 'orgId'); const modelId = s(fd, 'model_id'); const positionId = s(fd, 'positionId');
  const url = back(fd, `/app/${orgId}/equipment`);
  if (!UUID.test(orgId) || !UUID.test(modelId)) redirect(withQ(url, { e: 'model' }));
  const supabase = await createClient();
  const { data: m } = await supabase.from('equipment_models').select('warranty_years, equipment_types(fields)').eq('id', modelId).maybeSingle();
  if (!m) redirect(withQ(url, { e: 'model' }));
  const fields = ((m as unknown as { equipment_types: { fields: FieldDef[] } }).equipment_types?.fields) ?? [];
  const { specs, error: specErr } = readSpecs(fd, fields, 'unit');
  if (specErr) redirect(withQ(url, { e: specErr }));
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s(fd, k)) ? s(fd, k) : null);
  const purchase = date('purchase_date');
  let warranty = date('warranty_until');
  if (!warranty && purchase && m.warranty_years) { const d = new Date(purchase); d.setMonth(d.getMonth() + Math.round(Number(m.warranty_years) * 12)); warranty = d.toISOString().slice(0, 10); }
  const asset = s(fd, 'asset_code').toUpperCase();
  const { data: unit, error } = await supabase.from('equipment').insert({
    org_id: orgId, model_id: modelId, serial: s(fd, 'serial').slice(0, 80) || null, asset_code: asset || null,
    purchase_date: purchase, warranty_until: warranty, commissioned_on: date('commissioned_on'), specs, notes: s(fd, 'notes').slice(0, 2000) || null,
  }).select('id').single();
  if (error || !unit) redirect(withQ(url, { e: errKey(error) }));
  if (UUID.test(positionId)) {
    const { error: ie } = await supabase.rpc('install_equipment', { p_position: positionId, p_equipment: unit.id, p_disposition: s(fd, 'disposition') || 'removed' });
    if (ie) redirect(withQ(url, { e: errKey(ie) }));
    done(orgId, url, { ok: 'installed' });
  }
  done(orgId, `/app/${orgId}/equipment/${unit.id}`, { ok: 'created' });
}

export async function installUnit(fd: FormData) {
  const orgId = s(fd, 'orgId'); const positionId = s(fd, 'positionId'); const unitId = s(fd, 'unitId');
  const url = back(fd, `/app/${orgId}/positions/${positionId}`);
  if (!UUID.test(positionId) || !UUID.test(unitId)) redirect(withQ(url, { e: 'generic' }));
  const at = s(fd, 'at');
  const supabase = await createClient();
  const { error } = await supabase.rpc('install_equipment', { p_position: positionId, p_equipment: unitId, p_disposition: s(fd, 'disposition') || 'removed', ...(at ? { p_at: new Date(at).toISOString() } : {}) });
  if (error) redirect(withQ(url, { e: errKey(error) }));
  done(orgId, url, { ok: 'installed' });
}

export async function removeUnit(fd: FormData) {
  const orgId = s(fd, 'orgId'); const positionId = s(fd, 'positionId');
  const url = back(fd, `/app/${orgId}/positions/${positionId}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc('remove_equipment', { p_position: positionId, p_disposition: s(fd, 'disposition') || 'removed', p_notes: s(fd, 'notes').slice(0, 500) || undefined });
  if (error) redirect(withQ(url, { e: errKey(error) }));
  done(orgId, url, { ok: 'removedOk' });
}

export async function updateUnit(fd: FormData) {
  const orgId = s(fd, 'orgId'); const id = s(fd, 'unitId');
  const url = `/app/${orgId}/equipment/${id}`;
  if (!UUID.test(id)) redirect(`/app/${orgId}/equipment`);
  const supabase = await createClient();
  const { data: cur } = await supabase.from('equipment').select('model_id, equipment_models(equipment_types(fields))').eq('id', id).maybeSingle();
  if (!cur) redirect(`/app/${orgId}/equipment`);
  const fields = ((cur as unknown as { equipment_models: { equipment_types: { fields: FieldDef[] } } }).equipment_models?.equipment_types?.fields) ?? [];
  const { specs, error: specErr } = readSpecs(fd, fields, 'unit');
  if (specErr) redirect(withQ(url, { e: specErr }));
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s(fd, k)) ? s(fd, k) : null);
  const condition = s(fd, 'condition');
  const { data, error } = await supabase.from('equipment').update({
    serial: s(fd, 'serial').slice(0, 80) || null, asset_code: s(fd, 'asset_code').toUpperCase() || null,
    condition: ['ok', 'degraded', 'faulty', 'offline'].includes(condition) ? condition : 'ok',
    purchase_date: date('purchase_date'), commissioned_on: date('commissioned_on'), warranty_until: date('warranty_until'), specs, notes: s(fd, 'notes').slice(0, 2000) || null,
  }).eq('id', id).eq('org_id', orgId).select('id');
  if (error) redirect(withQ(url, { e: errKey(error) }));
  if (!data?.length) redirect(withQ(url, { e: 'forbidden' }));
  done(orgId, url, { ok: 'saved' });
}
