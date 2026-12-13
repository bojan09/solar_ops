// Plant rules shared by forms, server actions and pages. The database enforces the same limits (see the plants migration).
import type { PlantRow } from '@/lib/database.types';

export const PLANT_STATUSES = ['planned', 'commissioning', 'operational', 'limited', 'out_of_service', 'decommissioned'] as const;
export const MOUNTINGS = ['ground', 'roof', 'carport', 'floating'] as const;
export type PlantStatus = (typeof PLANT_STATUSES)[number];
export const PLANT_CODE = /^[A-Z0-9-]{2,12}$/;

export type PlantInput = Omit<PlantRow, 'id' | 'org_id' | 'created_at' | 'created_by' | 'updated_at' | 'updated_by'>;
export type PlantErrors = Partial<Record<keyof PlantInput | 'form', string>>;

const str = (fd: FormData, k: string, max: number) => { const v = String(fd.get(k) ?? '').trim(); return v ? v.slice(0, max) : null; };
function num(fd: FormData, k: string): number | null | 'bad' {
  const raw = String(fd.get(k) ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n < 1e8 ? Math.round(n * 100) / 100 : 'bad';
}

// FormData → clean values + error codes (keys of the copy's `err` map). Coordinates come as one "lat,lng" field.
export function parsePlantForm(fd: FormData): { value: PlantInput; errors: PlantErrors } {
  const errors: PlantErrors = {};
  const code = String(fd.get('code') ?? '').trim().toUpperCase();
  if (!PLANT_CODE.test(code)) errors.code = 'code';
  const name = String(fd.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 120) errors.name = 'name';
  const status = String(fd.get('status') ?? 'operational') as PlantStatus;
  if (!PLANT_STATUSES.includes(status)) errors.status = 'status';
  const mountingRaw = String(fd.get('mounting') ?? '');
  const mounting = (MOUNTINGS as readonly string[]).includes(mountingRaw) ? mountingRaw : null;
  const latRaw = String(fd.get('lat') ?? '').trim(); const lngRaw = String(fd.get('lng') ?? '').trim();
  let lat: number | null = null; let lng: number | null = null;
  if (latRaw || lngRaw) {
    lat = Number(latRaw); lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { errors.lat = 'coords'; lat = lng = null; }
  }
  const commissioned = String(fd.get('commissioned_on') ?? '').trim();
  if (commissioned && !/^\d{4}-\d{2}-\d{2}$/.test(commissioned)) errors.commissioned_on = 'date';
  const n = { dc_kwp: num(fd, 'dc_kwp'), ac_kw: num(fd, 'ac_kw'), export_limit_kw: num(fd, 'export_limit_kw') };
  for (const [k, v] of Object.entries(n)) if (v === 'bad') errors[k as keyof PlantErrors] = 'number';
  const ok = (v: number | null | 'bad') => (v === 'bad' ? null : v);
  return {
    value: {
      code, name, status, mounting, lat, lng,
      city: str(fd, 'city', 80), address: str(fd, 'address', 200), commissioned_on: commissioned || null,
      dc_kwp: ok(n.dc_kwp), ac_kw: ok(n.ac_kw), export_limit_kw: ok(n.export_limit_kw),
      grid_point: str(fd, 'grid_point', 120), voltage_level: str(fd, 'voltage_level', 40), dso: str(fd, 'dso', 80), description: str(fd, 'description', 2000),
    },
    errors,
  };
}

export const STATUS_TONE: Record<string, string> = {
  planned: 'bg-surface-2 text-ink-2', commissioning: 'bg-brand-soft text-brand-ink', operational: 'bg-ok-soft text-ok',
  limited: 'bg-warn-soft text-warn', out_of_service: 'bg-danger-soft text-danger', decommissioned: 'bg-surface-2 text-ink-3',
};
// Pin colour on the map (hex because Leaflet draws outside the CSS token system).
export const STATUS_PIN: Record<string, string> = {
  planned: '#64748b', commissioning: '#0369a1', operational: '#059669', limited: '#d97706', out_of_service: '#dc2626', decommissioned: '#94a3b8',
};
