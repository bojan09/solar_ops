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

export const ALARM_FIELDS: { key: keyof AlarmValues; required?: boolean; syn: string[] }[] = [
  { key: 'occurred_at', required: true, syn: ['occurrence time', 'occurred', 'occurred at', 'alarm time', 'start time', 'raised', 'time', 'date time', 'date', 'timestamp', 'fecha y hora en que ha ocurrido', 'hora de ocurrencia', 'zeitpunkt', 'datum uhrzeit', 'auftreten', 'време', 'настанат', 'време на настанување'] },
  { key: 'cleared_at', syn: ['clearance time', 'cleared', 'cleared at', 'clear time', 'recovery time', 'recovered', 'end time', 'fecha y hora de eliminación', 'hora de eliminación', 'behoben', 'gegangen', 'исчистен', 'време на исчистување'] },
  { key: 'serial', syn: ['sn', 'esn', 'device sn', 'serial number', 'serial no', 'serial', 'número de serie', 'seriennummer', 'сериски број'] },
  { key: 'device', syn: ['device name', 'device', 'alarm source', 'source', 'managed object', 'dispositivo', 'gerät', 'geraet', 'уред'] },
  { key: 'code', syn: ['alarm id', 'alarm code', 'event number', 'event no', 'event id', 'event code', 'code', 'id de alarma', 'ereignisnummer', 'код на аларм', 'код'] },
  { key: 'name', required: true, syn: ['alarm name', 'name', 'message', 'event message', 'event', 'description', 'nombre de alarma', 'meldung', 'ereignis', 'порака', 'аларм', 'опис'] },
  { key: 'severity', syn: ['severity', 'alarm severity', 'level', 'alarm level', 'importance', 'event type', 'type', 'severidad', 'nivel', 'schweregrad', 'typ', 'тежина', 'ниво'] },
];

export function guessAlarmMapping(headers: unknown[]): AlarmMapping {
  const hs = headers.map(norm);
  const used = new Set<number>();
  const out: AlarmMapping = {};
  for (const fd of ALARM_FIELDS) {
    const syn = fd.syn.map(norm);
    let i = hs.findIndex((h, k) => !used.has(k) && syn.includes(h));
    if (i < 0) i = hs.findIndex((h, k) => !used.has(k) && !!h && syn.some((s) => s.length > 3 && h.includes(s)));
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
  if (hs.some((h) => ['esn', 'alarm id', 'alarm name', 'managed object'].includes(h) || h.includes('fecha y hora en que ha ocurrido'))) return 'fusionsolar';
  if (hs.some((h) => ['event number', 'event no', 'ereignisnummer', 'meldung'].includes(h))) return 'sma';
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

// "2026-12-07 13:45:10", "2026/12/07 13:45", "07.12.2026 13:45:10", ISO with zone → ISO UTC; '' if empty, null if unreadable.
export function parseDateTime(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s || s === '-' || s === '--') return '';
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))) return new Date(Date.parse(s)).toISOString();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  let parts: string[];
  if (m) parts = [m[1], m[2], m[3], m[4] ?? '0', m[5] ?? '0', m[6] ?? '0'];
  else {
    m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (!m) return null;
    parts = [m[3], m[2], m[1], m[4] ?? '0', m[5] ?? '0', m[6] ?? '0'];
  }
  const [y, mo, d, h, mi, sec] = parts.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || sec > 59) return null;
  const iso = skopjeToUtc(y, mo, d, h, mi, sec);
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
