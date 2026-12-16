import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { getDict, fill } from '@/lib/i18n';
import { academyCopy } from '@/lib/copy/academy';
import { currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';
import { lessonPlace, myPath } from '@/lib/academy';
import { docOf, isSlug } from '@/lib/help';
import { HelpText } from '@/components/help/HelpText';
import { SubmitButton } from '@/components/SubmitButton';
import { markRead } from '../../../actions';
import { tourCopy } from '@/lib/copy/tour';
import { tourForSlug, tourHref } from '@/lib/tours';
import { Compass } from 'lucide-react';

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }): Promise<Metadata> {
  const { lessonId } = await params;
  const { lang } = await getDict();
  const slug = decodeURIComponent(lessonId).split('.').pop() ?? '';
  return { title: isSlug(slug) ? docOf(slug, lang).title : academyCopy(lang).title };
}

export default async function AcademyLesson({ params }: { params: Promise<{ orgId: string; pathId: string; lessonId: string }> }) {
  const { orgId, pathId, lessonId: raw } = await params;
  const lessonId = decodeURIComponent(raw);
  const user = (await currentUser())!;
  const me = (await membershipIn(orgId, user.id))!;
  const { lang } = await getDict();
  const c = academyCopy(lang);
  const p = await myPath(orgId, user.id, me.role, lang, pathId);
  const at = p && lessonPlace(p, lessonId);
  if (!p || !at || !isSlug(at.lesson.slug)) notFound();
  const base = `/app/${orgId}/academy/${p.id}`;
  const doc = docOf(at.lesson.slug, lang);
  const tour = tourForSlug(at.lesson.slug, me.role);
  const nextUrl = at.next ? `${base}/lesson/${encodeURIComponent(at.next.id)}` : `${base}/test/${at.mod.id}`;

  if (!at.mod.open) return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Link href={base} className="inline-flex min-h-9 items-center gap-1.5 self-start text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{c.back}</Link>
      <p className="error" role="alert">{c.err.locked}</p>
    </div>
  );

  return (
    <article className="flex max-w-3xl flex-col gap-6">
      <Link href={base} className="inline-flex min-h-9 items-center gap-1.5 self-start text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{p.title}</Link>
      <div className="animate-rise">
        <p className="text-xs font-medium text-ink-3">{fill(c.module, { n: String(at.n) })} · {at.mod.title} · {at.index + 1}/{at.mod.lessons.length}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="mt-2 text-lg text-ink-2">{doc.summary}</p>
      </div>
      <div className="card p-6 sm:p-8"><HelpText body={doc.body} /></div>
      {tour && <Link href={tourHref(orgId, tour)} className="btn self-start"><Compass className="size-4" aria-hidden />{tourCopy(lang).showMe}</Link>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {at.prev
          ? <Link href={`${base}/lesson/${encodeURIComponent(at.prev.id)}`} className="btn"><ArrowLeft className="size-4" aria-hidden />{at.prev.title}</Link>
          : <span />}
        {at.lesson.done ? (
          <span className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ok"><CheckCircle2 className="size-4" aria-hidden />{c.readDone}</span>
            <Link href={nextUrl} className="btn btn-primary">{at.next ? c.next : c.toTest}<ArrowRight className="size-4" aria-hidden /></Link>
          </span>
        ) : (
          <form action={markRead}>
            <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="pathId" value={p.id} />
            <input type="hidden" name="lessonId" value={at.lesson.id} /><input type="hidden" name="next" value={nextUrl} />
            <SubmitButton pending="…" className="btn btn-primary">{c.markRead}</SubmitButton>
          </form>
        )}
      </div>
    </article>
  );
}
