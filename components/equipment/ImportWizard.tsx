'use client';
// Import wizard: file → kind + column mapping → validated preview → chunked save with progress.
// Parsing happens in the browser (ported dependency-free readers); the server only receives clean rows.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { fill } from '@/lib/fill';
import type { ImportCopy } from '@/lib/copy/importing';
import { buildRows, detectKind, FIELDS, guessMapping, headerIndex, isFusionSolar, templateCsv, type ImportKind, type Mapping, type ModelRef } from '@/lib/importing';
import { importChunk } from '@/app/app/[orgId]/plants/[plantId]/import/actions';
import { readXlsx } from '@/lib/sheets/xlsx';
import { parseCsv } from '@/lib/sheets/csv';

const CHUNK = 1000;
const MAX_BYTES = 10 * 1024 * 1024;

type Props = { c: ImportCopy; lang: 'mk' | 'en'; orgId: string; plantId: string; models: ModelRef[]; backHref: string };

export function ImportWizard({ c, lang, orgId, plantId, models, backHref }: Props) {
  const [kind, setKind] = useState<ImportKind>('structure');
  const [file, setFile] = useState<{ name: string; rows: string[][]; header: number; fusion: boolean } | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [moduleModel, setModuleModel] = useState<string>(models.find((m) => m.typeKind === 'module')?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<Record<string, number> | null>(null);

  const headers = file ? file.rows[file.header].map((h) => String(h ?? '')) : [];
  const rows = useMemo(() => (file ? buildRows(kind, file.rows, file.header, mapping, { models, moduleModel: moduleModel || null }) : []), [file, kind, mapping, models, moduleModel]);
  const valid = rows.filter((r) => r.out);
  const invalid = rows.filter((r) => !r.out);

  async function onFile(f: File | undefined) {
    setErr(null); setResult(null); setFile(null);
    if (!f) return;
    if (f.size > MAX_BYTES) { setErr('file_too_large'); return; }
    setBusy(true);
    try {
      const data: string[][] = /\.xlsx$/i.test(f.name) ? await readXlsx(await f.arrayBuffer()) : parseCsv(await f.text());
      if (!data.length) throw Object.assign(new Error('empty'), { code: 'empty' });
      const header = headerIndex(data);
      const hs = data[header].map((h) => String(h ?? ''));
      const k = detectKind(hs) ?? kind;
      setKind(k); setMapping(guessMapping(k, hs));
      setFile({ name: f.name, rows: data, header, fusion: isFusionSolar(hs) });
    } catch (e) {
      setErr((e as { code?: string }).code ?? 'not_xlsx');
    } finally { setBusy(false); }
  }

  function switchKind(k: ImportKind) { setKind(k); if (file) setMapping(guessMapping(k, headers)); }

  async function run() {
    setBusy(true); setErr(null);
    const total = valid.length; const sum: Record<string, number> = {};
    setProgress({ done: 0, total });
    for (let i = 0; i < total; i += CHUNK) {
      const part = valid.slice(i, i + CHUNK);
      const res = await importChunk(orgId, plantId, kind, part.map((r) => r.out!), 1);
      if (!res.ok) {
        const at = res.row ? part[res.row - 1]?.row : part[0].row;
        setErr(fill(c.failedAt, { row: String(at ?? ''), msg: c.errors[res.error] ?? c.errors.generic }));
        setBusy(false); setProgress(null); return;
      }
      for (const [k, v] of Object.entries(res)) if (typeof v === 'number') sum[k] = (sum[k] ?? 0) + v;
      setProgress({ done: Math.min(i + CHUNK, total), total });
    }
    setResult(sum); setBusy(false); setProgress(null);
  }

  function download() {
    const blob = new Blob([templateCsv(kind, lang)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `solarops-${kind}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }

  if (result) {
    return (
      <section className="card flex flex-col items-start gap-3 p-6" role="status">
        <CheckCircle2 className="size-8 text-ok" aria-hidden />
        <h2 className="text-xl font-semibold">{c.doneTitle}</h2>
        <p className="text-ink-2">{kind === 'structure' ? fill(c.doneStructure, { created: String(result.created ?? 0), updated: String(result.updated ?? 0) }) : fill(c.doneUnits, { created: String(result.created ?? 0), existing: String(result.existing ?? 0), installed: String(result.installed ?? 0) })}</p>
        <div className="flex flex-wrap gap-2"><Link href={backHref} className="btn btn-primary">{c.back}</Link><button type="button" className="btn" onClick={() => { setResult(null); setFile(null); }}>{c.again}</button></div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <fieldset className="card space-y-3 p-6">
        <legend className="sr-only">{c.title}</legend>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
          {(['structure', 'units'] as ImportKind[]).map((k) => (
            <label key={k} className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-4 ${kind === k ? 'border-brand bg-brand-soft/40' : 'border-line'}`}>
              <span className="flex items-center gap-2 font-semibold"><input type="radio" name="kind" checked={kind === k} onChange={() => switchKind(k)} className="size-4" />{c.kinds[k]}</span>
              <span className="text-sm text-ink-2">{c.kindLead[k]}</span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <label className="label" htmlFor="imp-file">{c.file}</label>
            <input id="imp-file" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="input py-2" onChange={(e) => void onFile(e.target.files?.[0])} disabled={busy} />
          </div>
          <button type="button" className="btn" onClick={download}><Download className="size-4" aria-hidden />{c.template}</button>
        </div>
        {busy && !progress && <p className="flex items-center gap-2 text-sm text-ink-2"><Loader2 className="size-4 animate-spin" aria-hidden />{c.reading}</p>}
        {err && <p className="error" role="alert">{c.errors[err] ?? err}</p>}
        {file?.fusion && <p className="ok" role="status">{c.fusion}</p>}
      </fieldset>

      {file && (
        <section className="card space-y-4 p-6" aria-labelledby="map-h">
          <div className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-ok" aria-hidden /><h2 id="map-h" className="text-lg font-semibold">{c.mapping}</h2><span className="truncate text-sm text-ink-3">{file.name}</span></div>
          <p className="text-sm text-ink-2">{c.mappingLead}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS[kind].map((fd) => (
              <div key={fd.key}>
                <label className="label" htmlFor={`map-${fd.key}`}>{c.fieldNames[fd.key]}{fd.required ? ' *' : ''}</label>
                <select id={`map-${fd.key}`} className="input" value={mapping[fd.key] ?? ''} onChange={(e) => setMapping({ ...mapping, [fd.key]: e.target.value === '' ? null : Number(e.target.value) })}>
                  <option value="">{c.notMapped}</option>
                  {headers.map((h, i) => <option key={i} value={i}>{h || `#${i + 1}`}</option>)}
                </select>
              </div>
            ))}
            {kind === 'structure' && (
              <div>
                <label className="label" htmlFor="imp-mm">{c.moduleModel}</label>
                <select id="imp-mm" className="input" value={moduleModel} onChange={(e) => setModuleModel(e.target.value)}>
                  <option value="">—</option>{models.filter((m) => m.typeKind === 'module').map((m) => <option key={m.id} value={m.id}>{m.manufacturer} {m.model}</option>)}
                </select>
              </div>
            )}
          </div>
        </section>
      )}

      {file && rows.length > 0 && (
        <section className="card space-y-4 p-6" aria-labelledby="prev-h">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="prev-h" className="text-lg font-semibold">{c.preview}</h2>
            <p className="tabular text-sm"><span className="text-ok">{fill(c.valid, { n: String(valid.length) })}</span>{invalid.length > 0 && <> · <span className="text-danger">{fill(c.invalid, { n: String(invalid.length) })}</span></>}</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface-2 text-xs text-ink-3"><tr><th className="px-3 py-2">{c.row}</th>{FIELDS[kind].filter((fd) => mapping[fd.key] != null).map((fd) => <th key={fd.key} className="px-3 py-2">{c.fieldNames[fd.key]}</th>)}<th className="px-3 py-2">{c.problems}</th></tr></thead>
              <tbody className="divide-y divide-line">
                {[...invalid.slice(0, 50), ...valid.slice(0, Math.max(0, 50 - Math.min(invalid.length, 50)))].map((r) => (
                  <tr key={r.row} className={r.out ? '' : 'bg-danger-soft/50'}>
                    <td className="tabular px-3 py-2 text-ink-3">{r.row}</td>
                    {FIELDS[kind].filter((fd) => mapping[fd.key] != null).map((fd) => <td key={fd.key} className="tabular px-3 py-2">{r.values[fd.key]}</td>)}
                    <td className="px-3 py-2 text-danger">{r.errors.map((e) => c.errors[e] ?? e).join(', ')}</td>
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
            <button type="button" className="btn btn-primary" disabled={busy || valid.length === 0} onClick={() => void run()} aria-busy={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}{fill(c.run, { n: String(valid.length) })}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
