// Shared helpers for structure / catalogue / equipment: error mapping, spec parsing, labels.
import type { FieldDef, EquipmentTypeRow } from '@/lib/database.types';
import type { Lang } from '@/lib/i18n';

export const UUID = /^[0-9a-f-]{36}$/i;
export const POSITION_CODE = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;
export const CONDITION_TONE: Record<string, string> = { ok: 'bg-ok-soft text-ok', degraded: 'bg-warn-soft text-warn', faulty: 'bg-danger-soft text-danger', offline: 'bg-surface-2 text-ink-2' };
export const CONDITION_DOT: Record<string, string> = { ok: 'bg-ok', degraded: 'bg-warn', faulty: 'bg-danger', offline: 'bg-ink-3' };
export const LIFECYCLE_TONE: Record<string, string> = { registered: 'bg-brand-soft text-brand-ink', installed: 'bg-ok-soft text-ok', removed: 'bg-surface-2 text-ink-2', rma: 'bg-warn-soft text-warn', scrapped: 'bg-surface-2 text-ink-3', retired: 'bg-surface-2 text-ink-3' };

// Postgres / PostgREST error → copy key (lib/copy/equipment.ts err).
export function errKey(e: { code?: string; message?: string } | null): string {
  if (!e) return 'generic';
  const m = e.message ?? '';
  if (m.includes('position_parent_kind') || m.includes('position_parent')) return 'parent_kind';
  if (m.includes('type_mismatch')) return 'type_mismatch';
  if (m.includes('not_installable')) return 'not_installable';
  if (m.includes('structure_size')) return 'structure_size';
  if (m.includes('nothing_installed')) return 'nothing';
  if (e.code === '23505') return 'duplicate';
  if (e.code === '23503') return 'inUse';
  if (e.code === '42501') return 'forbidden';
  if (e.code === '23514' && m.includes('code')) return 'code';
  return 'generic';
}

export const typeName = (t: Pick<EquipmentTypeRow, 'name' | 'name_en'> | undefined | null, lang: Lang) => (t ? (lang === 'en' && t.name_en ? t.name_en : t.name) : '');
export const fieldLabel = (f: FieldDef, lang: Lang) => (lang === 'en' && f.labelEn ? f.labelEn : f.label);

// Reads spec_<key> inputs for one scope. Returns values (numbers as numbers) or the first error key.
export function readSpecs(fd: FormData, fields: FieldDef[], scope: 'model' | 'unit'): { specs: Record<string, string | number | null>; error: string | null } {
  const specs: Record<string, string | number | null> = {};
  for (const f of fields.filter((x) => x.scope === scope)) {
    const raw = String(fd.get(`spec_${f.key}`) ?? '').trim();
    if (!raw) { if (f.required) return { specs, error: 'required' }; continue; }
    if (f.type === 'number') {
      const n = Number(raw.replace(/\s/g, '').replace(',', '.'));
      if (!Number.isFinite(n)) return { specs, error: 'number' };
      specs[f.key] = n;
    } else if (f.type === 'select') {
      if (f.options?.length && !f.options.includes(raw)) return { specs, error: 'generic' };
      specs[f.key] = raw;
    } else if (f.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { specs, error: 'generic' };
      specs[f.key] = raw;
    } else specs[f.key] = raw.slice(0, 200);
  }
  return { specs, error: null };
}

export const modelLabel = (m: { manufacturer: string; model: string } | null | undefined) => (m ? `${m.manufacturer} ${m.model}` : '');
