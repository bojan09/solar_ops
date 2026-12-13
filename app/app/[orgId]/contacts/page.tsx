import type { Metadata } from 'next';
import { Archive, Contact, Pencil, Search } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { contactsCopy } from '@/lib/copy/contacts';
import { currentUser } from '@/lib/supabase/server';
import { contactsOf, membershipIn, plantsOf } from '@/lib/data';
import { ContactCard } from '@/components/contacts/ContactCard';
import { ContactForm } from '@/components/contacts/ContactForm';
import { SubmitButton } from '@/components/SubmitButton';
import { archiveContact } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: contactsCopy(lang).title };
}

export default async function Contacts({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = contactsCopy(lang);
  const owner = me.role === 'owner';
  const plantFilter = sp.plant && /^[0-9a-f-]{36}$/i.test(sp.plant) ? sp.plant : undefined;
  const [list, plants] = await Promise.all([contactsOf(orgId, plantFilter), plantsOf(orgId)]);
  const plantLabel = new Map(plants.map((p) => [p.id, p.code]));
  const back = `/app/${orgId}/contacts`;
  const okMsg = sp.cok && sp.cok in c ? (c as unknown as Record<string, string>)[sp.cok] : null;

  return (
    <div className="flex flex-col gap-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 max-w-3xl text-ink-2">{c.lead}</p></header>
      {okMsg && <p className="ok" role="status">{okMsg}</p>}
      {sp.ce && <p className="error" role="alert">{c.err[sp.ce] ?? c.err.generic}</p>}
      {owner && (
        <details className="card p-0" open={list.length === 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-6 font-semibold text-brand [&::-webkit-details-marker]:hidden">+ {c.add}</summary>
          <div className="border-t border-line p-6"><ContactForm c={c} orgId={orgId} plants={plants} back={back} /></div>
        </details>
      )}
      {plants.length > 1 && (
        <form className="flex gap-2" role="search">
          <select name="plant" defaultValue={plantFilter ?? ''} className="input w-auto" aria-label={c.fields.plants}>
            <option value="">{c.all}</option>{plants.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
          </select>
          <button className="btn" type="submit"><Search className="size-4" aria-hidden /><span className="sr-only">{c.fields.plants}</span></button>
        </form>
      )}
      {list.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Contact className="size-6" aria-hidden /></span>
          <p className="font-semibold">{c.none}</p><p className="max-w-md text-sm text-ink-2">{c.noneLead}</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((x) => (
            <li key={x.id}>
              <ContactCard c={c} x={x} plants={x.plant_ids.length ? x.plant_ids.map((id) => plantLabel.get(id)).filter(Boolean).join(', ') : c.allPlants}>
                {owner && (
                  <details className="w-full">
                    <summary className="btn btn-sm w-fit list-none [&::-webkit-details-marker]:hidden"><Pencil className="size-3.5" aria-hidden />{c.edit}</summary>
                    <div className="mt-3 border-t border-line pt-3">
                      <ContactForm c={c} orgId={orgId} plants={plants} x={x} back={back} idPrefix={`ct-${x.id.slice(0, 6)}`} />
                      <form action={archiveContact} className="mt-3 flex justify-end"><input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="contactId" value={x.id} /><SubmitButton pending="…" className="btn btn-sm btn-danger"><Archive className="size-3.5" aria-hidden />{c.archive}</SubmitButton></form>
                    </div>
                  </details>
                )}
              </ContactCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
