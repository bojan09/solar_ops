import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { ArrowLeft, History, MapPin, Pencil, QrCode } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { equipmentCopy } from '@/lib/copy/equipment';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, unitIn } from '@/lib/data';
import { CONDITION_TONE, LIFECYCLE_TONE, fieldLabel, typeName } from '@/lib/equipment';
import { formatNumber } from '@/lib/format';
import { SubmitButton } from '@/components/SubmitButton';
import { Attachments } from '@/components/attachments/Attachments';
import { SpecInputs } from '@/components/equipment/SpecInputs';
import { PrintButton } from '@/components/equipment/PrintButton';
import { updateUnit } from '../actions';

export async function generateMetadata({ params }: { params: Promise<{ orgId: string; unitId: string }> }): Promise<Metadata> {
  const { orgId, unitId } = await params;
  const r = await unitIn(orgId, unitId);
  return { title: r ? `${r.unit.equipment_models.model} · ${r.unit.serial ?? ''}` : 'Unit' };
}

export default async function UnitPage({ params, searchParams }: { params: Promise<{ orgId: string; unitId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId, unitId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const r = await unitIn(orgId, unitId);
  if (!r) notFound();
  const { unit, history } = r;
  const model = unit.equipment_models; const type = model.equipment_types;
  const { lang } = await getDict();
  const c = equipmentCopy(lang);
  const owner = me.role === 'owner';
  const base = `/app/${orgId}`;
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const origin = `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
  const qrSvg = await QRCode.toString(`${origin}${base}/equipment/${unit.id}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  const open = history.find((x) => !x.removed_at);
  const d = (v: string | null) => (v ? new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { dateStyle: 'medium', timeZone: 'Europe/Skopje' }).format(new Date(v)) : '—');
  const dt = (v: string) => new Intl.DateTimeFormat(lang === 'mk' ? 'mk-MK' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Skopje' }).format(new Date(v));
  const spec = (scope: 'model' | 'unit', src: Record<string, unknown>) => type.fields.filter((f) => f.scope === scope && src[f.key] != null && src[f.key] !== '')
    .map((f) => [fieldLabel(f, lang), `${typeof src[f.key] === 'number' ? formatNumber(src[f.key] as number, lang) : String(src[f.key])}${f.unit ? ` ${f.unit}` : ''}`] as const);
  const facts: (readonly [string, string])[] = [
    [c.fields.serial, unit.serial ?? '—'], [c.fields.assetCode, unit.asset_code ?? '—'], [c.fields.type, typeName(type, lang)],
    [c.fields.purchaseDate, d(unit.purchase_date)], [c.fields.commissioned, d(unit.commissioned_on)], [c.fields.warrantyUntil, d(unit.warranty_until)],
    ...spec('model', model.specs), ...spec('unit', unit.specs),
  ];
  const okMsg = sp.ok && sp.ok in c ? (c as unknown as Record<string, string>)[sp.ok] : null;

  return (
    <div className="flex flex-col gap-6">
      <Link href={`${base}/equipment`} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.equipment}</Link>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.e && <p className="error" role="alert">{c.err[sp.e] ?? c.err.generic}</p>}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap gap-2">
            <span className={`badge ${CONDITION_TONE[unit.condition] ?? ''}`}>{c.conditions[unit.condition]}</span>
            <span className={`badge ${LIFECYCLE_TONE[unit.lifecycle] ?? ''}`}>{c.lifecycles[unit.lifecycle]}</span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{model.manufacturer} {model.model}</h1>
          <p className="tabular mt-1 text-ink-2">{unit.serial ?? '—'}</p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-6" aria-labelledby="u-facts">
          <h2 id="u-facts" className="text-lg font-semibold">{c.specs}</h2>
          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {facts.map(([k, v]) => <div key={k} className="border-b border-line pb-2"><dt className="text-xs text-ink-3">{k}</dt><dd className="tabular mt-0.5 font-medium">{v}</dd></div>)}
          </dl>
          {unit.notes && <p className="mt-4 whitespace-pre-line text-ink-2">{unit.notes}</p>}
        </section>
        <div className="flex flex-col gap-4">
          <section className="card p-6" aria-labelledby="u-where">
            <h2 id="u-where" className="flex items-center gap-2 text-lg font-semibold"><MapPin className="size-5 text-brand" aria-hidden />{c.where2}</h2>
            {open?.positions ? (
              <Link href={`${base}/positions/${open.positions.id}`} className="mt-3 block rounded-xl border border-line p-4 hover:border-line-strong">
                <div className="tabular font-semibold">{open.positions.code}</div>
                <div className="text-sm text-ink-3">{open.positions.plants?.name} · {d(open.installed_at)}</div>
              </Link>
            ) : <p className="mt-3 text-ink-2">{c.notInstalled}</p>}
          </section>
          <section className="card p-6 print:shadow-none" aria-labelledby="u-qr">
            <h2 id="u-qr" className="flex items-center gap-2 text-lg font-semibold"><QrCode className="size-5 text-brand" aria-hidden />{c.qr}</h2>
            <p className="mt-1 text-sm text-ink-2">{c.qrLead}</p>
            <div className="mt-4 flex items-center gap-4">
              <div className="w-36 shrink-0 rounded-xl bg-white p-2" role="img" aria-label={c.qr} dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <div className="text-sm"><div className="font-semibold">{model.model}</div><div className="tabular text-ink-3">{unit.serial ?? unit.asset_code ?? ''}</div><div className="mt-3"><PrintButton label={c.print} /></div></div>
            </div>
          </section>
        </div>
      </div>

      <Attachments orgId={orgId} kind="equipment" ownerId={unit.id} lang={lang} canUpload={me.role !== 'viewer'} userId={user.id} isOwner={owner} back={`${base}/equipment/${unit.id}`} />

      <section className="card p-6" aria-labelledby="u-hist">
        <h2 id="u-hist" className="flex items-center gap-2 text-lg font-semibold"><History className="size-5 text-brand" aria-hidden />{c.history}</h2>
        {history.length ? (
          <ol className="mt-4 space-y-3 border-l-2 border-line pl-4">
            {history.map((x) => (
              <li key={x.id} className="relative">
                <span className={`absolute top-1.5 -left-[21px] size-2.5 rounded-full ${x.removed_at ? 'bg-line-strong' : 'bg-ok'}`} aria-hidden />
                <div className="text-sm font-medium">{x.positions ? <Link href={`${base}/positions/${x.positions.id}`} className="tabular hover:text-brand">{x.positions.code}</Link> : '—'} <span className="text-ink-3">· {x.positions?.plants?.name}</span></div>
                <div className="text-xs text-ink-3">{c.reasons[x.reason]} {dt(x.installed_at)} → {x.removed_at ? `${c.endReasons[x.end_reason ?? 'removed']} ${dt(x.removed_at)}` : c.now}</div>
              </li>
            ))}
          </ol>
        ) : <p className="mt-3 text-ink-2">{c.historyEmpty}</p>}
      </section>

      {owner && (
        <details className="card p-0">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-6 font-semibold [&::-webkit-details-marker]:hidden"><Pencil className="size-4 text-brand" aria-hidden />{c.editUnit}</summary>
          <form action={updateUnit} className="grid gap-3 border-t border-line p-6 sm:grid-cols-2">
            <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="unitId" value={unit.id} />
            <div><label className="label" htmlFor="eu-cond">{c.fields.condition}</label><select id="eu-cond" name="condition" defaultValue={unit.condition} className="input">{Object.entries(c.conditions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className="label" htmlFor="eu-serial">{c.fields.serial}</label><input id="eu-serial" name="serial" defaultValue={unit.serial ?? ''} maxLength={80} className="input tabular" /></div>
            <div><label className="label" htmlFor="eu-asset">{c.fields.assetCode}</label><input id="eu-asset" name="asset_code" defaultValue={unit.asset_code ?? ''} maxLength={40} className="input tabular uppercase" /></div>
            <div><label className="label" htmlFor="eu-pd">{c.fields.purchaseDate}</label><input id="eu-pd" name="purchase_date" type="date" defaultValue={unit.purchase_date ?? ''} className="input" /></div>
            <div><label className="label" htmlFor="eu-co">{c.fields.commissioned}</label><input id="eu-co" name="commissioned_on" type="date" defaultValue={unit.commissioned_on ?? ''} className="input" /></div>
            <div><label className="label" htmlFor="eu-wu">{c.fields.warrantyUntil}</label><input id="eu-wu" name="warranty_until" type="date" defaultValue={unit.warranty_until ?? ''} className="input" /></div>
            <SpecInputs fields={type.fields} scope="unit" lang={lang} values={unit.specs} idPrefix="eu" />
            <div className="sm:col-span-2"><label className="label" htmlFor="eu-notes">{c.fields.notes}</label><textarea id="eu-notes" name="notes" rows={2} defaultValue={unit.notes ?? ''} className="input" /></div>
            <div className="flex justify-end sm:col-span-2"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
          </form>
        </details>
      )}
    </div>
  );
}
