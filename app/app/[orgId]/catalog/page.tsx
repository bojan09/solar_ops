import type { Metadata } from 'next';
import Link from 'next/link';
import { Package, Trash2 } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { equipmentCopy } from '@/lib/copy/equipment';
import { currentUser } from '@/lib/supabase/server';
import { catalogOf, membershipIn } from '@/lib/data';
import { fieldLabel, typeName } from '@/lib/equipment';
import { formatNumber } from '@/lib/format';
import { ModelForm } from '@/components/equipment/ModelForm';
import { SubmitButton } from '@/components/SubmitButton';
import { deleteModel } from '../equipment/actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: equipmentCopy(lang).catalog };
}

export default async function Catalog({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = equipmentCopy(lang);
  const owner = me.role === 'owner';
  const { types, models } = await catalogOf(orgId);
  const okMsg = sp.ok && sp.ok in c ? (c as unknown as Record<string, string>)[sp.ok] : null;
  const specLine = (t: (typeof types)[number], m: (typeof models)[number]) => t.fields.filter((f) => f.scope === 'model' && m.specs[f.key] != null && m.specs[f.key] !== '')
    .map((f) => `${fieldLabel(f, lang)}: ${typeof m.specs[f.key] === 'number' ? formatNumber(m.specs[f.key] as number, lang) : m.specs[f.key]}${f.unit ? ` ${f.unit}` : ''}`).join(' · ');

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex gap-1 text-sm" aria-label={c.equipment}>
        <Link href={`/app/${orgId}/equipment`} className="rounded-lg px-3 py-2 font-medium text-ink-2 hover:bg-surface-2">{c.equipment}</Link>
        <span aria-current="page" className="rounded-lg bg-brand-soft px-3 py-2 font-medium text-brand-ink">{c.catalog}</span>
      </nav>
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.catalog}</h1><p className="mt-1 text-ink-2">{c.catalogLead}</p></header>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.e && <p className="error" role="alert">{c.err[sp.e] ?? c.err.generic}</p>}

      {owner && (
        <details className="card p-0" open={models.length === 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-6 font-semibold text-brand [&::-webkit-details-marker]:hidden">+ {c.newModel}</summary>
          <div className="border-t border-line p-6"><ModelForm c={c} lang={lang} orgId={orgId} types={types} back={`/app/${orgId}/catalog`} /></div>
        </details>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {types.map((t) => {
          const ms = models.filter((m) => m.type_id === t.id);
          return (
            <section key={t.id} className="card overflow-hidden p-0" aria-labelledby={`t-${t.id}`}>
              <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
                <h2 id={`t-${t.id}`} className="flex items-center gap-2 font-semibold"><Package className="size-4 text-brand" aria-hidden />{typeName(t, lang)}</h2>
                <span className="flex items-center gap-2"><span className="tabular text-xs text-ink-3">{fill(c.modelCount, { n: String(ms.length) })}</span><span className="badge bg-surface-2 text-ink-3">{t.org_id ? c.own : c.standard}</span></span>
              </div>
              {ms.length ? (
                <ul className="divide-y divide-line">
                  {ms.map((m) => (
                    <li key={m.id} className="flex items-start gap-3 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{m.manufacturer} {m.model}</div>
                        <div className="mt-0.5 text-xs text-ink-3">{specLine(t, m) || '—'}{m.warranty_years ? ` · ${c.fields.warrantyYears}: ${formatNumber(Number(m.warranty_years), lang)}` : ''}</div>
                      </div>
                      {owner && (
                        <form action={deleteModel}>
                          <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="modelId" value={m.id} />
                          <SubmitButton pending="…" className="btn btn-sm btn-danger"><Trash2 className="size-3.5" aria-hidden /><span className="sr-only">{c.del} {m.manufacturer} {m.model}</span></SubmitButton>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="px-5 py-4 text-sm text-ink-3">{c.noModels}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
