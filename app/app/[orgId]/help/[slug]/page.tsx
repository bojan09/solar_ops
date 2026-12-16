import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { helpCopy } from '@/lib/copy/help';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { META, canRead, docOf, isSlug } from '@/lib/help';
import { HelpText } from '@/components/help/HelpText';
import { PrintButton } from '@/components/help/PrintButton';
import { tourCopy } from '@/lib/copy/tour';
import { tourForSlug, tourHref } from '@/lib/tours';
import { Compass } from 'lucide-react';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { lang } = await getDict();
  return { title: isSlug(slug) ? docOf(slug, lang).title : helpCopy(lang).title };
}

export default async function HelpArticle({ params }: { params: Promise<{ orgId: string; slug: string }> }) {
  const { orgId, slug } = await params;
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  if (!isSlug(slug) || !canRead(slug, me.role)) notFound();
  const { lang } = await getDict();
  const c = helpCopy(lang);
  const doc = docOf(slug, lang);
  const base = `/app/${orgId}/help`;
  const related = META[slug].related.filter((s) => canRead(s, me.role));
  const roles = META[slug].roles.map((r) => c.roles[r]).join(', ');
  const tour = tourForSlug(slug, me.role);

  return (
    <article className="flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={base} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.back}</Link>
        <span className="flex flex-wrap gap-2">
          {tour && <Link href={tourHref(orgId, tour)} className="btn btn-sm"><Compass className="size-3.5" aria-hidden />{tourCopy(lang).showMe}</Link>}
          <PrintButton label={c.print} />
        </span>
      </div>
      {/* A div, not <header>: the print stylesheet hides the app's header bars. */}
      <div className="animate-rise">
        <p className="text-xs font-medium text-ink-3">{fill(c.forRole, { roles })}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="mt-2 text-lg text-ink-2">{doc.summary}</p>
      </div>
      <div className="card p-6 sm:p-8"><HelpText body={doc.body} /></div>
      {related.length > 0 && (
        <section aria-labelledby="rel-h" className="flex flex-col gap-3 print:hidden">
          <h2 id="rel-h" className="font-semibold">{c.related}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {related.map((s) => {
              const d = docOf(s, lang);
              return (
                <li key={s}>
                  <Link href={`${base}/${s}`} className="card card-hover group flex items-center gap-3 p-4">
                    <span className="min-w-0 flex-1"><span className="block font-medium">{d.title}</span><span className="block truncate text-sm text-ink-3">{d.summary}</span></span>
                    <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
