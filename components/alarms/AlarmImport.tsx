'use client';
// Alarm import: plant + file → column mapping → preview → chunked save. The browser reads the file (times are taken as
// plant local time, Europe/Skopje); the database matches devices, removes duplicates and raises faults.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { fill } from '@/lib/fill';
import type { AlarmsCopy } from '@/lib/copy/alarms';
import { ALARM_FIELDS, detectSource, findAlarmHeader, guessAlarmMapping, importable, readAlarmRows, type AlarmMapping, type AlarmSource } from '@/lib/alarms';
import { importAlarmChunk } from '@/app/app/[orgId]/alarms/actions';
import { readXlsx } from '@/lib/sheets/xlsx';
import { parseCsv } from '@/lib/sheets/csv';

const CHUNK = 1000;
const MAX_BYTES = 10 * 1024 * 1024;
const KEYS = ['created', 'faults', 'linked', 'review', 'duplicates', 'cleared', 'unmatched'] as const;

// A corrected column mapping is remembered per header layout (this browser only), so the next export from the same
// portal maps itself. Storage can be unavailable (private mode); then the guess is used.
const mapKey = (headers: string[]) => `solarops.alarmMap.${headers.map((h) => h.trim().toLowerCase()).join('|').slice(0, 400)}`;
function savedMapping(headers: string[]): AlarmMapping | null {
  try {
    const m = JSON.parse(localStorage.getItem(mapKey(headers)) ?? 'null') as AlarmMapping | null;
    return m && Object.values(m).every((v) => v === null || (Number.isInteger(v) && v >= 0 && v < headers.length)) ? m : null;
  } catch { return null; }
}
function saveMapping(headers: string[], m: AlarmMapping) { try { localStorage.setItem(mapKey(headers), JSON.stringify(m)); } catch { /* storage unavailable */ } }

type Props = { c: AlarmsCopy; orgId: string; backHref: string; plants: { id: string; label: string }[]; initialPlant: string };

export function AlarmImport({ c, orgId, backHref, plants, initialPlant }: Props) {
  const [plant, setPlant] = useState(initialPlant);
  const [file, setFile] = useState<{ name: string; rows: string[][]; header: number; source: AlarmSource } | null>(null);
  const [mapping, setMapping] = useState<AlarmMapping>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<Record<string, number> | null>(null);

  const headers = file ? file.rows[file.header].map((h) => String(h ?? '')) : [];
  const items = useMemo(() => (file ? readAlarmRows(file.rows, file.header, mapping) : []), [file, mapping]);
  const ok = items.filter(importable);
  const bad = items.filter((i) => !importable(i));
  const dt = (iso: string) => (iso ? new Date(iso).toLocaleString('sv-SE', { timeZone: 'Europe/Skopje' }).slice(0, 16) : '—');

  async function onFile(f: File | undefined) {
    setErr(null); setResult(null); setFile(null);
    if (!f) return;
    if (f.size > MAX_BYTES) { setErr('file_too_large'); return; }
    setBusy(true);
    try {
      const data: string[][] = /\.xlsx$/i.test(f.name) ? await readXlsx(await f.arrayBuffer(), { keepTime: true }) : parseCsv(await f.text());
      if (!data.length) throw Object.assign(new Error('empty'), { code: 'empty' });
      const header = findAlarmHeader(data);
      if (header < 0) throw Object.assign(new Error('no_header'), { code: 'no_header' });
      const hs = data[header].map((h) => String(h ?? ''));
      setMapping(savedMapping(hs) ?? guessAlarmMapping(hs));
      setFile({ name: f.name, rows: data, header, source: detectSource(hs) });
    } catch (e) {
      setErr((e as { code?: string }).code ?? 'not_xlsx');
    } finally { setBusy(false); }
  }

  async function run() {
    setBusy(true); setErr(null);
    const total = ok.length; const sum: Record<string, number> = Object.fromEntries(KEYS.map((k) => [k, 0]));
    setProgress({ done: 0, total });
    for (let i = 0; i < total; i += CHUNK) {
      const part = ok.slice(i, i + CHUNK);
      const res = await importAlarmChunk(orgId, plant, file!.source, file!.name, part.map((x) => x.values));
      if (!res.ok) {
        const at = res.row ? part[res.row - 1]?.row : undefined;
        const msg = c.err[res.error] ?? c.err.generic;
        setErr(at ? fill(c.err.failedAt, { row: String(at), msg }) : msg);
        setBusy(false); setProgress(null); return;
      }
      for (const k of KEYS) sum[k] += res[k] ?? 0;
      setProgress({ done: Math.min(i + CHUNK, total), total });
    }
    saveMapping(headers, mapping);
    setResult(sum); setBusy(false); setProgress(null);
  }

  if (result) {
    const n = (k: string) => String(result[k] ?? 0);
    return (
      <section className="card flex flex-col items-start gap-3 p-6" role="status">
        <CheckCircle2 className="size-8 text-ok" aria-hidden />
        <h2 className="text-xl font-semibold">{c.doneTitle}</h2>
        <p className="text-ink-2">{fill(c.doneLine, { created: n('created'), faults: n('faults'), linked: n('linked'), review: n('review'), cleared: n('cleared'), duplicates: n('duplicates') })}</p>
        {result.unmatched > 0 && <p className="text-sm text-warn">{fill(c.unmatchedLine, { n: n('unmatched') })}</p>}
        <div className="flex flex-wrap gap-2">
          <Link href={`${backHref}?v=${result.review ? 'review' : 'all'}`} className="btn btn-primary">{c.toList}</Link>
          <button type="button" className="btn" onClick={() => { setResult(null); setFile(null); }}>{c.again}</button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <fieldset className="card grid gap-4 p-6 sm:grid-cols-2">
        <legend className="sr-only">{c.importTitle}</legend>
        <div>
          <label className="label" htmlFor="alm-plant">{c.plant}</label>
          <select id="alm-plant" className="input" value={plant} onChange={(e) => setPlant(e.target.value)} disabled={busy}>
            {plants.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="alm-file">{c.file}</label>
          <input id="alm-file" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="input py-2" onChange={(e) => void onFile(e.target.files?.[0])} disabled={busy} />
        </div>
        {busy && !progress && <p className="flex items-center gap-2 text-sm text-ink-2 sm:col-span-2"><Loader2 className="size-4 animate-spin" aria-hidden />{c.reading}</p>}
        {err && <p className="error sm:col-span-2" role="alert">{c.err[err] ?? err}</p>}
      </fieldset>

      {file && (
        <section className="card space-y-4 p-6" aria-labelledby="alm-map-h">
          <div className="flex flex-wrap items-center gap-2">
            <FileSpreadsheet className="size-5 text-ok" aria-hidden /><h2 id="alm-map-h" className="text-lg font-semibold">{c.mapping}</h2>
            <span className="truncate text-sm text-ink-3">{file.name} · {c.sources[file.source]}</span>
          </div>
          <p className="text-sm text-ink-2">{c.mappingLead}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ALARM_FIELDS.map((fd) => (
              <div key={fd.key}>
                <label className="label" htmlFor={`alm-map-${fd.key}`}>{c.fields[fd.key]}{fd.required ? ' *' : ''}</label>
                <select id={`alm-map-${fd.key}`} className="input" value={mapping[fd.key] ?? ''} onChange={(e) => setMapping({ ...mapping, [fd.key]: e.target.value === '' ? null : Number(e.target.value) })}>
                  <option value="">{c.notMapped}</option>
                  {headers.map((h, i) => <option key={i} value={i}>{h || `#${i + 1}`}</option>)}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      {file && items.length > 0 && (
        <section className="card space-y-4 p-6" aria-labelledby="alm-prev-h">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="alm-prev-h" className="text-lg font-semibold">{c.preview}</h2>
            <p className="tabular text-sm"><span className="text-ok">{fill(c.rowsFound, { n: String(ok.length) })}</span>{bad.length > 0 && <> · <span className="text-danger">{fill(c.rowsBad, { n: String(bad.length) })}</span></>}</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface-2 text-xs text-ink-3"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">{c.fields.occurred_at}</th><th className="px-3 py-2">{c.fields.device}</th><th className="px-3 py-2">{c.fields.name}</th><th className="px-3 py-2">{c.fields.severity}</th><th className="px-3 py-2">{c.fields.cleared_at}</th><th className="px-3 py-2" /></tr></thead>
              <tbody className="divide-y divide-line">
                {[...bad.slice(0, 20), ...ok.slice(0, Math.max(0, 30 - Math.min(bad.length, 20)))].map((i) => (
                  <tr key={i.row} className={importable(i) ? '' : 'bg-danger-soft/50'}>
                    <td className="tabular px-3 py-2 text-ink-3">{i.row}</td>
                    <td className="tabular whitespace-nowrap px-3 py-2">{dt(i.values.occurred_at)}</td>
                    <td className="tabular px-3 py-2">{i.values.serial || i.values.device || '—'}</td>
                    <td className="px-3 py-2">{i.values.code && <span className="tabular text-ink-3">{i.values.code} · </span>}{i.values.name || '—'}</td>
                    <td className="px-3 py-2">{c.severities[i.values.severity]}</td>
                    <td className="tabular whitespace-nowrap px-3 py-2">{dt(i.values.cleared_at)}</td>
                    <td className="px-3 py-2 text-danger">{i.issues.map((x) => c.err[x] ?? x).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {progress && (
              <div className="flex min-w-48 flex-1 items-center gap-3" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-brand transition-[width]" style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} /></div>
                <span className="tabular text-sm text-ink-2">{fill(c.running, { done: String(progress.done), total: String(progress.total) })}</span>
              </div>
            )}
            <button type="button" className="btn btn-primary" disabled={busy || ok.length === 0} onClick={() => void run()} aria-busy={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}{fill(c.run, { n: String(ok.length) })}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
