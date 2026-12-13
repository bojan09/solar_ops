import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDict } from '@/lib/i18n';
import { opsCopy } from '@/lib/copy/ops';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn, settingsOf } from '@/lib/data';
import { SubmitButton } from '@/components/SubmitButton';
import { updateSettings } from '../ops/actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: opsCopy(lang).settings };
}

export default async function Settings({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  if ((await membershipIn(orgId, user.id))?.role !== 'owner') notFound();
  const { lang } = await getDict();
  const c = opsCopy(lang);
  const s = await settingsOf(orgId);
  const n = (k: string, label: string, v: number) => (
    <div><label className="label" htmlFor={`st-${k}`}>{label}</label><input id={`st-${k}`} name={k} inputMode="decimal" required defaultValue={String(v)} className="input tabular" /></div>
  );
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.settings}</h1><p className="mt-1 text-ink-2">{c.settingsLead}</p></header>
      {sp.ook && <p className="ok" role="status">{c.done[sp.ook]}</p>}
      {sp.oe && <p className="error" role="alert">{c.err[sp.oe] ?? c.err.generic}</p>}
      <form action={updateSettings} className="card grid gap-4 p-6 sm:grid-cols-3">
        <input type="hidden" name="orgId" value={orgId} />
        <div className="sm:col-span-3">{n('tariff', c.tariff, s.tariff)}</div>
        <p className="font-semibold sm:col-span-3">{c.thresholds}</p>
        {n('medium', c.thMedium, s.thresholds.medium)}{n('high', c.thHigh, s.thresholds.high)}{n('critical', c.thCritical, s.thresholds.critical)}
        <div className="flex justify-end sm:col-span-3"><SubmitButton pending={c.saving} className="btn btn-primary">{c.save}</SubmitButton></div>
      </form>
    </div>
  );
}
