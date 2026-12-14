'use client';
// Production import: plant + file → date / production columns and unit → preview → chunked save.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { fill } from '@/lib/fill';
import type { ProductionCopy } from '@/lib/copy/production';
import { findProdHeader, guessProdMapping, prodImportable, readProdRows, unitOf, type ProdMapping, type Unit } from '@/lib/production';
import { importProductionChunk } from '@/app/app/[orgId]/production/actions';
import { readXlsx } from '@/lib/sheets/xlsx';
import { parseCsv } from '@/lib/sheets/csv';

const CHUNK = 1000;
const MAX_BYTES = 10 * 1024 * 1024;
type Props = { c: ProductionCopy; orgId: string; backHref: string; plants: { id: string; label: string }[]; initialPlant: string; today: string };

const sourceOf = (headers: string[]) => {
  const h = headers.join('|').toLowerCase();
  if (h.includes('statistical period') || h.includes('pv yield')) return 'fusionsolar';
  if (h.includes('pv generation') || h.includes('ertrag') || h.includes('total yield [')) return 'sma';
  return 'file';
};

export function ProductionImport({ c, orgId, backHref, plants, initialPlant, today }: Props) {
  const [plant, setPlant] = useState(initialPlant);
  const [file, setFile] = useState<{ name: string; rows: string[][]; header: number } | null>(null);
  const [mapping, setMapping] = useState<ProdMapping>({ day: null, kwh: null });
  const [unit, setUnit] = useState<Unit>('kwh');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);

  const headers = file ? file.rows[file.header].map((h) => String(h ?? '')) : [];
  const items = useMemo(() => (file ? readProdRows(file.rows, file.header, mapping, unit, today) : []), [file, mapping, unit, today]);
  const ok = items.filter(prodImportable);
  const bad = items.filter((i) => !prodImportable(i));

  async function onFile(f: File | undefined) {
    setErr(null); setResult(null); setFile(null);
    if (!f) return;
    if (f.size > MAX_BYTES) { setErr('file_too_large'); return; }
    setBusy(true);
    try {
      const data: string[][] = /\.xlsx$/i.test(f.name) ? await readXlsx(await f.arrayBuffer()) : parseCsv(await f.text());
      if (!data.length) throw Object.assign(new Error('empty'), { code: 'empty' });
      const header = findProdHeader(data);
      if (header < 0) throw Object.assign(new Error('no_header'), { code: 'no_header' });
      const m = guessProdMapping(data[header]);
      setMapping(m); setUnit(m.kwh === null ? 'kwh' : unitOf(data[header][m.kwh]));
      setFile({ name: f.name, rows: data, header });
    } catch (e) { setErr((e as { code?: string }).code ?? 'not_xlsx'); } finally { setBusy(false); }
  }

  async function run() {
    setBusy(true); setErr(null);
    const total = ok.length; const sum = { created: 0, updated: 0 };
    setProgress({ done: 0, total });
    for (let i = 0; i < total; i += CHUNK) {
      const part = ok.slice(i, i + CHUNK);
      const res = await importProductionChunk(orgId, plant, sourceOf(headers), part.map((x) => ({ day: x.day, kwh: x.kwh! })));
      if (!res.ok) {
        const at = res.row ? part[res.row - 1]?.row : undefined; const msg = c.err[res.error] ?? c.err.generic;
        setErr(at ? fill(c.err.failedAt, { row: String(at), msg }) : msg); setBusy(false); setProgress(null); return;
      }
      sum.created += res.created; sum.updated += res.updated;
      setProgress({ done: Math.min(i + CHUNK, total), total });
    }
    setResult(sum); setBusy(false); setProgress(null);
  }

  if (result) {
    return (
      <section className="card flex flex-col items-start gap-3 p-6" role="status">
        <CheckCircle2 className="size-8 text-ok" aria-hidden />
        <h2 className="text-xl font-semibold">{c.doneTitle}</h2>
        <p className="text-ink-2">{fill(c.doneLine, { created: String(result.created), updated: String(result.updated) })}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`${backHref}?period=year&plant=${plant}`} className="btn btn-primary">{c.toList}</Link>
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
          <label className="label" htmlFor="pi-plant">{c.plant}</label>
          <select id="pi-plant" className="input" value={plant} onChange={(e) => setPlant(e.target.value)} disabled={busy}>{plants.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </div>
        <div>
          <label className="label" htmlFor="pi-file">{c.file}</label>
          <input id="pi-file" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="input py-2" onChange={(e) => void onFile(e.target.files?.[0])} disabled={busy} />
        </div>
        {busy && !progress && <p className="flex items-center gap-2 text-sm text-ink-2 sm:col-span-2"><Loader2 className="size-4 animate-spin" aria-hidden />{c.reading}</p>}
        {err && <p className="error sm:col-span-2" role="alert">{c.err[err] ?? err}</p>}
      </fieldset>

      {file && (
        <section className="card space-y-4 p-6" aria-labelledby="pi-map-h">
          <div className="flex flex-wrap items-center gap-2"><FileSpreadsheet className="size-5 text-ok" aria-hidden /><h2 id="pi-map-h" className="text-lg font-semibold">{c.mapping}</h2><span className="truncate text-sm text-ink-3">{file.name}</span></div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(['day', 'kwh'] as const).map((k) => (
              <div key={k}>
                <label className="label" htmlFor={`pi-map-${k}`}>{k === 'day' ? c.dayCol : c.kwhCol} *</label>
                <select id={`pi-map-${k}`} className="input" value={mapping[k] ?? ''} onChange={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); setMapping({ ...mapping, [k]: v }); if (k === 'kwh' && v !== null) setUnit(unitOf(headers[v])); }}>
                  <option value="">{c.notMapped}</option>{headers.map((h, i) => <option key={i} value={i}>{h || `#${i + 1}`}</option>)}
                </select>
              </div>
            ))}
            <div>
              <label className="label" htmlFor="pi-unit">{c.unit}</label>
              <select id="pi-unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}><option value="wh">Wh</option><option value="kwh">kWh</option><option value="mwh">MWh</option></select>
            </div>
          </div>
        </section>
      )}

      {file && items.length > 0 && (
        <section className="card space-y-4 p-6" aria-labelledby="pi-prev-h">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="pi-prev-h" className="text-lg font-semibold">{c.preview}</h2>
            <p className="tabular text-sm"><span className="text-ok">{fill(c.rowsOk, { n: String(ok.length) })}</span>{bad.length > 0 && <> · <span className="text-danger">{fill(c.rowsBad, { n: String(bad.length) })}</span></>}</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="bg-surface-2 text-xs text-ink-3"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">{c.day}</th><th className="px-3 py-2 text-right">kWh</th><th className="px-3 py-2" /></tr></thead>
              <tbody className="divide-y divide-line">
                {[...bad.slice(0, 15), ...ok.slice(0, Math.max(0, 25 - Math.min(bad.length, 15)))].map((i) => (
                  <tr key={i.row} className={prodImportable(i) ? '' : 'bg-danger-soft/50'}>
                    <td className="tabular px-3 py-2 text-ink-3">{i.row}</td><td className="tabular px-3 py-2">{i.day || '—'}</td>
                    <td className="tabular px-3 py-2 text-right">{i.kwh ?? '—'}</td><td className="px-3 py-2 text-danger">{i.issues.map((x) => c.err[x] ?? x).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {progress && <span className="tabular text-sm text-ink-2" role="status">{fill(c.running, { done: String(progress.done), total: String(progress.total) })}</span>}
            <button type="button" className="btn btn-primary" disabled={busy || ok.length === 0} onClick={() => void run()} aria-busy={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}{fill(c.run, { n: String(ok.length) })}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
