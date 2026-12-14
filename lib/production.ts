// Daily production files (FusionSolar plant report, SMA Sunny Portal energy export, any CSV/XLSX with a date and a kWh
// column). Columns are guessed from synonyms and checked by the person; the unit is read from the header ("(kWh)",
// "[MWh]", "Wh"). Pure functions: the browser runs them for the preview; the database re-checks every row.

export type ProdMapping = { day: number | null; kwh: number | null };
export type ProdItem = { row: number; day: string; kwh: number | null; issues: string[] };
export type Unit = 'kwh' | 'mwh' | 'wh';

const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFKC').replace(/[_\-.:()/[\]]+/g, ' ').replace(/\s+/g, ' ').trim();

const DAY_SYN = ['statistical period', 'date', 'day', 'datum', 'fecha', 'датум', 'ден', 'time', 'period', 'zeit'];
// Most specific first: daily PV yield, then generic yield/energy. "total"/"cumulative" columns are avoided.
const KWH_SYN = ['pv yield', 'yield kwh', 'daily yield', 'pv generation', 'energy yield', 'production', 'generation', 'yield', 'energy', 'ertrag', 'erzeugung', 'producción', 'производство', 'енергија'];
const AVOID = ['total yield', 'cumulative', 'lifetime', 'consumption', 'feed in', 'grid', 'purchased', 'export', 'revenue', 'income', 'co2', 'irradiat', 'power'];

export function guessProdMapping(headers: unknown[]): ProdMapping {
  const hs = headers.map(norm);
  const find = (syn: string[], avoid: string[] = []) => {
    for (const s of syn) { const i = hs.findIndex((h) => h === s); if (i >= 0) return i; }
    for (const s of syn) { const i = hs.findIndex((h) => h.includes(s) && !avoid.some((a) => h.includes(a))); if (i >= 0) return i; }
    return null;
  };
  return { day: find(DAY_SYN), kwh: find(KWH_SYN, AVOID) };
}

export function findProdHeader(rows: unknown[][]) {
  for (let i = 0; i < Math.min(15, rows.length); i++) {
    const m = guessProdMapping(rows[i] ?? []);
    if (m.day !== null && m.kwh !== null) return i;
  }
  return -1;
}

export function unitOf(header: unknown): Unit {
  const h = String(header ?? '').toLowerCase();
  if (/\bmwh\b/.test(h)) return 'mwh';
  if (/(^|[^km])wh\b/.test(h) && !/kwh/.test(h)) return 'wh';
  return 'kwh';
}

// Date only: "2026-12-07", "2026/12/07", "07.12.2026", "12/07/2026" (US when the middle number cannot be a month),
// with or without a time after it. Returns YYYY-MM-DD or null.
export function parseDay(v: unknown): string | null {
  const s = String(v ?? '').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[ T])/.exec(s);
  let y: number, mo: number, d: number;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else {
    m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:$|[ T,])/.exec(s);
    if (!m) return null;
    const us = m[0].includes('/') && +m[2] > 12;
    y = +m[3]; mo = us ? +m[1] : +m[2]; d = us ? +m[2] : +m[1];
  }
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

// "1 234,5" / "1,234.5" / "1234.5" → number.
export function parseNumber(v: unknown): number | null {
  let s = String(v ?? '').trim().replace(/\s| /g, '');
  if (!s || s === '-' || s === '--') return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function readProdRows(rows: unknown[][], header: number, m: ProdMapping, unit: Unit, today: string): ProdItem[] {
  const factor = unit === 'mwh' ? 1000 : unit === 'wh' ? 0.001 : 1;
  const seen = new Map<string, number>();
  const out = rows.slice(header + 1).filter((r) => (r ?? []).some((c) => String(c ?? '').trim())).map((r, i): ProdItem => {
    const issues: string[] = [];
    const day = m.day == null ? null : parseDay(r[m.day]);
    const raw = m.kwh == null ? null : parseNumber(r[m.kwh]);
    const kwh = raw == null ? null : Math.round(raw * factor * 100) / 100;
    if (!day) issues.push('day');
    else if (day > today) issues.push('future');
    if (kwh == null || kwh < 0) issues.push('kwh');
    return { row: header + i + 2, day: day ?? '', kwh, issues };
  });
  // Totals rows and repeated days: keep the last value of a day, mark earlier ones.
  out.forEach((it, i) => { if (it.day) { if (seen.has(it.day)) out[seen.get(it.day)!].issues.push('duplicate'); seen.set(it.day, i); } });
  return out;
}

export const prodImportable = (i: ProdItem) => i.issues.length === 0;
