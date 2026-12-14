// Alarm exports from monitoring portals (FusionSolar, SMA Sunny Portal, or any CSV/XLSX), ported from the prototype.
// Neither vendor publishes a fixed header list (headers follow the portal language and the columns shown), so columns
// are guessed from synonyms (en / es / de / mk) and the person checks the mapping before importing. Pure functions:
// the browser runs them for the preview; the database re-checks every row (import_alarms).

export const ALARM_SEVERITIES = ['critical', 'major', 'minor', 'warning'] as const;
export type AlarmSeverity = (typeof ALARM_SEVERITIES)[number];
export type AlarmSource = 'fusionsolar' | 'sma' | 'file';
export type AlarmMapping = Record<string, number | null>;
export type AlarmValues = { occurred_at: string; cleared_at: string; serial: string; device: string; code: string; name: string; severity: AlarmSeverity };
export type AlarmItem = { row: number; values: AlarmValues; issues: string[] };

const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFKC').replace(/[_\-.:()/]+/g, ' ').replace(/\s+/g, ' ').trim();

// Order matters: earlier fields claim their column first, and within a field earlier synonyms win (most specific first).
// Huawei SmartPVMS wording ("Occurred On", "Cleared On", "Alarm Source", ESN), SMA ennexOS / Sunny Portal wording
// ("Event number", "Message", "Category"), Spanish / German portal languages and Macedonian.
export const ALARM_FIELDS: { key: keyof AlarmValues; required?: boolean; syn: string[] }[] = [
  { key: 'occurred_at', required: true, syn: ['occurrence time', 'occurred on', 'occurred at', 'occurred', 'first occurred', 'alarm time', 'raised time', 'generated time', 'alarm generation time', 'start time', 'raised', 'occurrence', 'date time', 'timestamp', 'time', 'date', 'fecha y hora en que ha ocurrido', 'hora de ocurrencia', 'fecha', 'zeitpunkt', 'datum uhrzeit', 'auftreten', 'kommt', 'datum', 'време на настанување', 'настанат', 'време'] },
  { key: 'cleared_at', syn: ['clearance time', 'cleared on', 'cleared at', 'cleared time', 'clear time', 'recovery time', 'recovered time', 'restore time', 'end time', 'cleared', 'recovered', 'clearance', 'fecha y hora de eliminación', 'hora de eliminación', 'behoben', 'gegangen', 'ende', 'време на исчистување', 'исчистен'] },
  { key: 'serial', syn: ['device esn', 'device sn', 'inverter sn', 'serial number', 'serial no', 'esn', 'sn', 's n', 'serial', 'número de serie', 'seriennummer', 'seriennr', 'сериски број'] },
  { key: 'device', syn: ['device name', 'inverter name', 'equipment name', 'object name', 'alarm source', 'managed object', 'device', 'inverter', 'source', 'dispositivo', 'gerätename', 'gerät', 'geraet', 'назив на уред', 'уред'] },
  { key: 'code', syn: ['alarm id', 'alarm code', 'event number', 'event no', 'event id', 'event code', 'error code', 'fault code', 'code', 'id de alarma', 'código', 'ereignisnummer', 'fehlercode', 'код на аларм', 'код'] },
  { key: 'severity', syn: ['alarm severity', 'severity', 'alarm level', 'level', 'importance', 'priority', 'event category', 'category', 'event type', 'type', 'severidad', 'nivel', 'schweregrad', 'kategorie', 'typ', 'тежина', 'ниво'] },
  { key: 'name', required: true, syn: ['alarm name', 'event message', 'event text', 'message', 'alarm', 'name', 'event', 'description', 'nombre de alarma', 'mensaje', 'meldung', 'ereignis', 'назив на аларм', 'порака', 'аларм', 'опис'] },
];

export function guessAlarmMapping(headers: unknown[]): AlarmMapping {
  const hs = headers.map(norm);
  const used = new Set<number>();
  const out: AlarmMapping = {};
  for (const fd of ALARM_FIELDS) {
    const syn = fd.syn.map(norm);
    let i = -1;
    for (const sy of syn) { i = hs.findIndex((h, k) => !used.has(k) && h === sy); if (i >= 0) break; }
    if (i < 0) for (const sy of syn) { if (sy.length <= 3) continue; i = hs.findIndex((h, k) => !used.has(k) && h.includes(sy)); if (i >= 0) break; }
    out[fd.key] = i >= 0 ? i : null;
    if (i >= 0) used.add(i);
  }
  return out;
}

// Header row: the first of the top ten rows with the required columns and at least three known ones.
export function findAlarmHeader(rows: unknown[][]) {
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const m = guessAlarmMapping(rows[i] ?? []);
    if (m.occurred_at !== null && m.name !== null && Object.values(m).filter((v) => v !== null).length >= 3) return i;
  }
  return -1;
}

export function detectSource(headers: unknown[]): AlarmSource {
  const hs = headers.map(norm);
  if (hs.some((h) => ['esn', 'device esn', 'alarm id', 'alarm name', 'alarm source', 'managed object', 'occurred on'].includes(h) || h.includes('fecha y hora en que ha ocurrido'))) return 'fusionsolar';
  if (hs.some((h) => ['event number', 'event no', 'ereignisnummer', 'meldung', 'serial no'].includes(h))) return 'sma';
  return 'file';
}

const SEV_WORDS: Record<AlarmSeverity, string[]> = {
  critical: ['critical', 'crítica', 'critica', 'kritisch', 'критичен', 'критично', 'fatal'],
  major: ['major', 'error', 'fault', 'mayor', 'fehler', 'störung', 'stoerung', 'главен', 'голем', 'грешка', 'дефект', 'disturbance'],
  minor: ['minor', 'menor', 'gering', 'помал', 'мал'],
  warning: ['warning', 'warnung', 'advertencia', 'information', 'info', 'hinweis', 'notice', 'предупредување', 'информација'],
};
// Unknown words → warning, so the alarm waits for review instead of raising a fault.
export function parseSeverity(v: unknown): AlarmSeverity {
  const s = norm(v);
  if (!s) return 'warning';
  for (const sev of ALARM_SEVERITIES) if (SEV_WORDS[sev].some((w) => s === w || s.includes(w))) return sev;
  return 'warning';
}

// Portal times are local plant time (Europe/Skopje): CET, CEST from the last Sunday of March to the last Sunday of October.
const lastSunday = (y: number, m: number) => { const d = new Date(Date.UTC(y, m + 1, 0)); return d.getUTCDate() - d.getUTCDay(); };
export function skopjeToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number) {
  const dstStart = Date.UTC(y, 2, lastSunday(y, 2), 1);
  const dstEnd = Date.UTC(y, 9, lastSunday(y, 9), 1);
  const guess = Date.UTC(y, mo - 1, d, h, mi, s) - 3600000;
  const off = guess >= dstStart && guess < dstEnd ? 2 : 1;
  return new Date(Date.UTC(y, mo - 1, d, h, mi, s) - off * 3600000).toISOString();
}

// Accepted: "2026-12-07 13:45:10", "2026/12/07 13:45", "07.12.2026 13:45:10", "12/07/2026 01:45:10 PM" (US order when
// AM/PM is given), ISO with Z, and any of these followed by an explicit offset ("+01:00", "UTC+1", "GMT+08:00"), which
// then replaces the plant-time assumption. Returns ISO UTC; '' if empty or a dash; null if unreadable.
export function parseDateTime(v: unknown): string | null {
  let s = String(v ?? '').trim();
  if (!s || s === '-' || s === '--' || s === 'N/A') return '';
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/i.test(s) && !Number.isNaN(Date.parse(s))) return new Date(Date.parse(s)).toISOString();
  let offsetMin: number | null = null;
  const off = /\s*(?:(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?|(?:UTC|GMT|Z)|([+-])(\d{2}):?(\d{2}))\s*$/i.exec(s);
  if (off && off.index > 0) {
    const sign = off[1] ?? off[4]; const hh = off[2] ?? off[5]; const mm = off[3] ?? off[6];
    offsetMin = sign ? (sign === '-' ? -1 : 1) * (Number(hh) * 60 + Number(mm ?? 0)) : 0;
    s = s.slice(0, off.index).trim();
  }
  let ampm: string | null = null;
  const ap = /\s*([ap])\.?\s?m\.?$/i.exec(s);
  if (ap) { ampm = ap[1].toLowerCase(); s = s.slice(0, ap.index).trim(); }
  let parts: string[];
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/.exec(s);
  if (m) parts = [m[1], m[2], m[3], m[4] ?? '0', m[5] ?? '0', m[6] ?? '0'];
  else {
    m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/.exec(s);
    if (!m) return null;
    // Day first (Europe) unless AM/PM marks a US export, or the second number cannot be a month.
    const us = !!ampm || (m[0].includes('/') && Number(m[2]) > 12);
    parts = us ? [m[3], m[1], m[2], m[4] ?? '0', m[5] ?? '0', m[6] ?? '0'] : [m[3], m[2], m[1], m[4] ?? '0', m[5] ?? '0', m[6] ?? '0'];
  }
  const [y, mo, d, h0, mi, sec] = parts.map(Number);
  if (ampm && (h0 < 1 || h0 > 12)) return null;
  const h = ampm ? (h0 % 12) + (ampm === 'p' ? 12 : 0) : h0;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || sec > 59) return null;
  const iso = offsetMin === null ? skopjeToUtc(y, mo, d, h, mi, sec) : new Date(Date.UTC(y, mo - 1, d, h, mi, sec) - offsetMin * 60000).toISOString();
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

export function readAlarmRows(rows: unknown[][], header: number, mapping: AlarmMapping): AlarmItem[] {
  const get = (r: unknown[], k: string) => (mapping[k] == null ? '' : String(r[mapping[k]!] ?? '').trim());
  return rows.slice(header + 1).filter((r) => (r ?? []).some((c) => String(c ?? '').trim())).map((r, i) => {
    const issues: string[] = [];
    const occurred = parseDateTime(get(r, 'occurred_at'));
    const cleared = parseDateTime(get(r, 'cleared_at'));
    if (!occurred) issues.push('time');
    if (cleared === null) issues.push('clearedTime');
    const name = get(r, 'name'); const code = get(r, 'code');
    if (!name && !code) issues.push('name');
    return {
      row: header + i + 2, issues,
      values: { occurred_at: occurred || '', cleared_at: cleared || '', serial: get(r, 'serial'), device: get(r, 'device'), code, name: name || code, severity: parseSeverity(get(r, 'severity')) },
    };
  });
}

// Only time and name stop a row; an unreadable cleared time is dropped (the alarm stays active).
export const importable = (i: AlarmItem) => !i.issues.includes('time') && !i.issues.includes('name');
