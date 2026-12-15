import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Search } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { helpCopy } from '@/lib/copy/help';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { articlesFor, searchHelp, type Kind } from '@/lib/help';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: helpCopy(lang).title };
}

const ORDER: Kind[] = ['start', 'daily', 'setup', 'account'];

// Help home: search (server-side, works without JavaScript and offline-cached pages) and articles by group.
export default async function Help({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<{ q?: string }> }) {
  const { orgId } = await params;
  const { q = '' } = await searchParams;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = helpCopy(lang);
  const base = `/app/${orgId}/help`;
  const query = q.trim().slice(0, 80);
  const all = articlesFor(me.role, lang);
  const found = query ? searchHelp(query, me.role, lang) : null;
  const card = (a: { slug: string; title: string; summary: string }) => (
    <li key={a.slug}>
      <Link href={`${base}/${a.slug}`} className="card card-hover group flex h-full items-start gap-3 p-4">
        <span className="min-w-0 flex-1"><span className="block font-semibold">{a.title}</span><span className="mt-1 block text-sm text-ink-2">{a.summary}</span></span>
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </li>
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="animate-rise"><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></header>
      <form action={base} role="search" className="flex gap-2">
        <label htmlFor="help-q" className="sr-only">{c.search}</label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input id="help-q" name="q" type="search" defaultValue={query} placeholder={c.searchPh} className="input pl-9" />
        </div>
        <button type="submit" className="btn btn-primary">{c.go}</button>
      </form>

      {found ? (
        <section aria-labelledby="res-h" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-2"><h2 id="res-h" className="font-semibold">{fill(c.results, { q: query })}</h2><Link href={base} className="text-sm font-medium text-brand">{c.clear}</Link></div>
          {found.length ? <ul className="grid gap-3 sm:grid-cols-2">{found.map(card)}</ul> : <p className="card text-ink-2">{c.none}</p>}
        </section>
      ) : (
        ORDER.map((k) => {
          const list = all.filter((a) => a.kind === k);
          return list.length ? (
            <section key={k} aria-labelledby={`k-${k}`} className="flex flex-col gap-3">
              <h2 id={`k-${k}`} className="text-sm font-semibold tracking-wide text-ink-3 uppercase">{c.kinds[k]}</h2>
              <ul className="grid gap-3 sm:grid-cols-2">{list.map(card)}</ul>
            </section>
          ) : null;
        })
      )}
    </div>
  );
}
