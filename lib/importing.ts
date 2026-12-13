// Spreadsheet import (phase 2c): field definitions with column-name synonyms (mk / en / FusionSolar), column mapping,
// value normalisation and per-row validation. Pure functions; the browser runs them for the preview and the database
// re-checks everything when the rows are saved (import_structure / import_units).

export type ImportKind = 'structure' | 'units';
export type Field = { key: string; required?: boolean; syn: string[] };
export type Mapping = Record<string, number | null>;
export type Row = { row: number; values: Record<string, string>; errors: string[]; out: Record<string, unknown> | null };

const f = (key: string, syn: string[], required = false): Field => ({ key, syn: [key, ...syn], required });
export const FIELDS: Record<ImportKind, Field[]> = {
  structure: [
    f('block', ['блок', 'block code', 'код на блок', 'subarray', 'поле']),
    f('inverter', ['инвертер', 'инвертор', 'inverter code', 'inv', 'код на инвертер'], true),
    f('inverter_kwp', ['kwp', 'dc kwp', 'моќност', 'inverter kwp', 'dc capacity', 'rated kw', 'номинална моќност kw']),
    f('mppt', ['mppt no', 'mppt input', 'mppt влез']),
    f('string', ['стринг', 'низа', 'string code', 'pv string', 'pv']),
    f('modules', ['панели', 'модули', 'modules per string', 'panels', 'панели во стринг', 'number of modules']),
  ],
  units: [
    f('serial', ['сериски број', 'сериски', 'serial number', 'sn', 's/n', 'esn', 'device sn', 'serial no'], true),
    f('model', ['модел', 'device model', 'equipment model', 'manufacturer model', 'модел на опрема', 'device type'], true),
    f('position', ['позиција', 'position code', 'код на позиција', 'location code', 'шифра на позиција']),
    f('asset_code', ['инвентарна ознака', 'asset id', 'asset code', 'asset tag']),
    f('purchase_date', ['набавено', 'датум на набавка', 'purchased', 'purchase']),
    f('commissioned_on', ['пуштање во работа', 'commissioned', 'commissioning date', 'датум на пуштање', 'installation date']),
    f('warranty_until', ['гаранција до', 'warranty', 'warranty until', 'warranty end']),
    f('device_name', ['device name', 'device name new', 'назив на уред', 'name']),
  ],
};

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[_\-.:()]+/g, ' ').replace(/\s+/g, ' ').trim();

// FusionSolar "Export Basic Info" device list: a device name and an SN / ESN column.
export function isFusionSolar(headers: string[]) {
  const hs = headers.map(norm);
  return (hs.includes('device name') || hs.includes('device name new')) && (hs.includes('sn') || hs.includes('esn') || hs.includes('device sn'));
}

export function guessMapping(kind: ImportKind, headers: string[]): Mapping {
  const hs = headers.map(norm);
  const used = new Set<number>();
  const out: Mapping = {};
  for (const fd of FIELDS[kind]) {
    const syn = fd.syn.map(norm);
    let i = hs.findIndex((h, k) => !used.has(k) && syn.includes(h));
    if (i < 0) i = hs.findIndex((h, k) => !used.has(k) && !!h && syn.some((s) => s.length > 3 && h.includes(s)));
    out[fd.key] = i >= 0 ? i : null;
    if (i >= 0) used.add(i);
  }
  return out;
}

export function detectKind(headers: string[]): ImportKind | null {
  if (isFusionSolar(headers)) return 'units';
  let best: { kind: ImportKind; hits: number } | null = null;
  for (const kind of ['structure', 'units'] as ImportKind[]) {
    const m = guessMapping(kind, headers);
    const reqOk = FIELDS[kind].filter((x) => x.required).every((x) => m[x.key] !== null);
    const hits = Object.values(m).filter((v) => v !== null).length;
    if (reqOk && (!best || hits > best.hits)) best = { kind, hits };
  }
  return best?.kind ?? null;
}

// The first row with at least two non-empty cells is the header (portal exports often start with a title line).
export function headerIndex(rows: string[][]) {
  const i = rows.findIndex((r) => r.filter((c) => String(c ?? '').trim()).length >= 2);
  return i < 0 ? 0 : i;
}

export function parseDate(v: string): string | null | '' {
  const s = String(v || '').trim();
  if (!s) return '';
  let m: string[] | null = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) { const d = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s); if (d) m = [s, d[3], d[2].padStart(2, '0'), d[1].padStart(2, '0')]; }
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  const dt = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso ? iso : null;
}
export function parseNumber(v: string): number | null | '' {
  const s = String(v ?? '').trim().replace(/\s/g, '');
  if (!s) return '';
  const t = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const CODE = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;
const up = (v: string) => String(v || '').trim().toUpperCase();
const pad2 = (n: string) => n.padStart(2, '0');

export type ModelRef = { id: string; manufacturer: string; model: string; typeKind: string };

// Rows → validated items. Structure: MPPT / string may be plain numbers (1, 2…) and become INV-M01 / INV-S01.
export function buildRows(kind: ImportKind, rows: string[][], header: number, mapping: Mapping, ctx: { models: ModelRef[]; moduleModel?: string | null }): Row[] {
  const fields = FIELDS[kind];
  const byName = new Map<string, ModelRef[]>();
  for (const m of ctx.models) for (const k of [norm(m.model), norm(`${m.manufacturer} ${m.model}`)]) byName.set(k, [...(byName.get(k) ?? []), m]);
  const seen = new Map<string, number>();
  const out: Row[] = [];
  rows.slice(header + 1).forEach((r, idx) => {
    const values = Object.fromEntries(fields.map((fd) => [fd.key, mapping[fd.key] == null ? '' : String(r[mapping[fd.key]!] ?? '').trim()]));
    if (!Object.values(values).some(Boolean)) return;
    const errors: string[] = [];
    let o: Record<string, unknown> | null = null;
    if (kind === 'structure') {
      const inv = up(values.inverter);
      const sub = (v: string, prefix: string) => { const x = up(v); return /^\d{1,3}$/.test(x) ? `${inv}-${prefix}${pad2(x)}` : x; };
      const block = up(values.block); const mppt = sub(values.mppt, 'M'); const str = sub(values.string, 'S');
      if (!inv) errors.push('inverter_required'); else if (!CODE.test(inv)) errors.push('code');
      for (const c of [block, mppt, str]) if (c && !CODE.test(c)) errors.push('code');
      const kwp = parseNumber(values.inverter_kwp); if (kwp === null) errors.push('number');
      const mods = parseNumber(values.modules); if (mods === null || (typeof mods === 'number' && (mods < 1 || mods > 200 || !Number.isInteger(mods)))) errors.push('modules');
      if (str) { const k = `s:${str}`; seen.set(k, (seen.get(k) ?? 0) + 1); if (seen.get(k)! > 1) errors.push('dup_file'); }
      o = { block: block || null, inverter: inv, inverter_kwp: kwp === '' ? null : kwp, mppt: mppt || null, string: str || null, modules: mods === '' ? null : mods, module_model: str ? ctx.moduleModel ?? null : null };
    } else {
      const serial = String(values.serial || '').trim();
      if (!serial) errors.push('serial_required'); else if (serial.length > 80) errors.push('serial');
      const ms = byName.get(norm(values.model)) ?? [];
      if (!values.model) errors.push('model_required'); else if (!ms.length) errors.push('model_unknown'); else if (ms.length > 1) errors.push('model_ambiguous');
      const dates: Record<string, string | null> = {};
      for (const k of ['purchase_date', 'commissioned_on', 'warranty_until']) { const d = parseDate(values[k]); if (d === null) errors.push('date'); dates[k] = d || null; }
      if (serial) { const k = `u:${norm(values.model)}:${serial}`; seen.set(k, (seen.get(k) ?? 0) + 1); if (seen.get(k)! > 1) errors.push('dup_file'); }
      const pos = up(values.position);
      o = { model_id: ms.length === 1 ? ms[0].id : null, serial, asset_code: null, position: pos || null, ...dates, notes: values.device_name ? `FusionSolar: ${values.device_name}` : null };
    }
    out.push({ row: header + idx + 2, values, errors: [...new Set(errors)], out: errors.length ? null : o });
  });
  return out;
}

export function templateCsv(kind: ImportKind, lang: 'mk' | 'en') {
  const head = kind === 'structure'
    ? (lang === 'mk' ? ['Блок', 'Инвертер', 'kWp', 'MPPT', 'Стринг', 'Панели'] : ['Block', 'Inverter', 'kWp', 'MPPT', 'String', 'Panels'])
    : (lang === 'mk' ? ['Сериски број', 'Модел', 'Позиција', 'Пуштање во работа', 'Гаранција до'] : ['Serial number', 'Model', 'Position', 'Commissioned', 'Warranty until']);
  const ex = kind === 'structure'
    ? [['SK01-A', 'SK01-A-INV01', '110', '1', '1', '22'], ['SK01-A', 'SK01-A-INV01', '110', '1', '2', '22'], ['SK01-A', 'SK01-A-INV02', '110', '1', '1', '22']]
    : [['HV2100001', 'Huawei SUN2000-100KTL-M2', 'SK01-A-INV01', '2022-05-01', '2032-05-01'], ['HV2100002', 'SUN2000-100KTL-M2', '', '', '']];
  const esc = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return `﻿${[head, ...ex].map((r) => r.map(esc).join(';')).join('\r\n')}\r\n`;
}
