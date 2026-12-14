import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDict } from '@/lib/i18n';
import { opsCopy } from '@/lib/copy/ops';
import { createClient, currentUser } from '@/lib/supabase/server';
import { membershipIn, settingsOf } from '@/lib/data';
import { SubmitButton } from '@/components/SubmitButton';
import { updateSettings } from '../ops/actions';
import { setAutoFault } from '../alarms/actions';
import { setYieldTable } from '../production/actions';
import { productionCopy } from '@/lib/copy/production';
import { accountCopy } from '@/lib/copy/account';
import { deleteCompany } from '../../account/actions';
import { Download, Trash2 } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import { alarmsCopy } from '@/lib/copy/alarms';
import { ALARM_SEVERITIES } from '@/lib/alarms';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: opsCopy(lang).settings };
}

const TH = { medium: 2000, high: 10000, critical: 40000 };

export default async function Settings({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const { lang } = await getDict();
  const c = opsCopy(lang);
  const s = await settingsOf(orgId);
  const a = alarmsCopy(lang);
  const pc = productionCopy(lang);
  const ac = accountCopy(lang);
  const supabase = await createClient();
  const { data: org } = await supabase.from('organizations').select('name').eq('id', orgId).single();
  const n = (k: string, label: string, v: number) => (
    <div><label className="label" htmlFor={`st-${k}`}>{label}</label><input id={`st-${k}`} name={k} inputMode="decimal" required defaultValue={String(v)} className="input tabular" /></div>
  );
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.settings}</h1><p className="mt-1 text-ink-2">{c.settingsLead}</p></header>
      {sp.ook && <p className="ok" role="status">{c.done[sp.ook]}</p>}
      {sp.oe && <p className="error" role="alert">{c.err[sp.oe] ?? pc.err[sp.oe] ?? c.err.generic}</p>}
      <form action={updateSettings} className="card grid gap-4 p-6 sm:grid-cols-3">
        <input type="hidden" name="orgId" value={orgId} />
        <div className="sm:col-span-3">{n('tariff', c.tariff, s.tariff ?? 5500)}</div>
        <p className="font-semibold sm:col-span-3">{c.thresholds}</p>
        {n('medium', c.thMedium, (s.thresholds ?? TH).medium)}{n('high', c.thHigh, (s.thresholds ?? TH).high)}{n('critical', c.thCritical, (s.thresholds ?? TH).critical)}
        <div className="flex justify-end sm:col-span-3"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
      </form>
      <form action={setYieldTable} className="card flex flex-col gap-4 p-6">
        <input type="hidden" name="orgId" value={orgId} />
        <div><h2 className="text-lg font-semibold">{pc.yieldTitle}</h2><p className="mt-1 text-sm text-ink-2">{pc.yieldLead}</p></div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {pc.months.map((m, i) => (
            <div key={m}><label className="label" htmlFor={`y${i}`}>{m}</label><input id={`y${i}`} name={`y${i}`} inputMode="decimal" required defaultValue={formatNumber(s.yieldTable[i], lang)} className="input tabular" /></div>
          ))}
        </div>
        <div className="flex justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
      </form>
      <form action={setAutoFault} className="card flex flex-col gap-4 p-6">
        <input type="hidden" name="orgId" value={orgId} />
        <div><h2 className="text-lg font-semibold">{a.autoTitle}</h2><p className="mt-1 text-sm text-ink-2">{a.autoLead}</p></div>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{a.autoTitle}</legend>
          {ALARM_SEVERITIES.map((lv) => (
            <label key={lv} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 has-checked:border-brand has-checked:bg-brand-soft/40">
              <input type="checkbox" name="levels" value={lv} defaultChecked={s.alarmAutoFault.includes(lv)} className="size-4" />{a.severities[lv]}
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
      </form>
      <section id="danger" className="card flex flex-col gap-5 p-6" aria-labelledby="data-h">
        <h2 id="data-h" className="text-lg font-semibold">{ac.data}</h2>
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1"><p className="font-medium">{ac.exportOrg}</p><p className="text-sm text-ink-2">{ac.exportOrgLead}</p></div>
          <a href={`/app/${orgId}/export`} className="btn" download><Download className="size-4" aria-hidden />{ac.exportOrg}</a>
        </div>
        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <div><p className="font-medium text-danger">{ac.deleteOrg}</p><p className="text-sm text-ink-2">{ac.deleteOrgLead}</p></div>
          {sp.de && <p className="error" role="alert">{ac.err[sp.de] ?? ac.err.generic}</p>}
          <form action={deleteCompany} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="orgId" value={orgId} />
            <div className="min-w-0 flex-1"><label className="label" htmlFor="del-org">{ac.typeName} („{org?.name}“)</label><input id="del-org" name="confirm" required autoComplete="off" className="input" /></div>
            <SubmitButton pending={ac.saving} className="btn btn-danger"><Trash2 className="size-4" aria-hidden />{ac.deleteForever}</SubmitButton>
          </form>
        </div>
      </section>
    </div>
  );
}
