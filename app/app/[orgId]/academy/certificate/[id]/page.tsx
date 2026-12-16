import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Award, Sun } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { academyCopy } from '@/lib/copy/academy';
import { createClient } from '@/lib/supabase/server';
import { academyPaths, certificateIn } from '@/lib/academy';
import { fmtDate } from '@/lib/dates';
import { PrintButton } from '@/components/help/PrintButton';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: academyCopy(lang).certificate };
}

// Readable by the holder and the company's Owners (RLS); printable to PDF with the browser's dialog.
export default async function Certificate({ params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  const cert = await certificateIn(orgId, id);
  if (!cert) notFound();
  const { lang } = await getDict();
  const c = academyCopy(lang);
  const supabase = await createClient();
  const [{ data: person }, { data: org }, paths] = await Promise.all([
    supabase.from('profiles').select('full_name, email').eq('id', cert.user_id).maybeSingle(),
    supabase.from('organizations').select('name').eq('id', orgId).maybeSingle(),
    academyPaths(lang),
  ]);
  const path = paths.find((p) => p.id === cert.path_id);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/app/${orgId}/academy/${cert.path_id}`} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-brand"><ArrowLeft className="size-4" aria-hidden />{path?.title ?? c.title}</Link>
        <PrintButton label={c.print} />
      </div>
      <div className="card relative overflow-hidden p-8 text-center sm:p-12 print:border-2">
        <div aria-hidden className="pointer-events-none absolute inset-3 rounded-xl border border-line" />
        <p className="inline-flex items-center gap-2 text-sm font-semibold tracking-wide text-brand"><Sun className="size-4" aria-hidden />SolarOps</p>
        <Award className="mx-auto mt-6 size-14 text-sun-strong" aria-hidden />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">{c.certTitle}</h1>
        <p className="mt-8 text-3xl font-semibold sm:text-4xl">{person?.full_name || person?.email || '—'}</p>
        <p className="mt-4 text-ink-2">{c.certLine}</p>
        <p className="mt-1 text-xl font-semibold">{path?.title ?? cert.path_id}</p>
        <p className="mt-4 text-ink-2">{c.certAt} <span className="font-medium text-ink">{org?.name ?? '—'}</span></p>
        <dl className="mx-auto mt-10 grid max-w-sm grid-cols-2 gap-4 text-sm">
          <div><dt className="text-ink-3">{c.certIssued}</dt><dd className="font-medium">{fmtDate(lang)(cert.issued_at)}</dd></div>
          <div><dt className="text-ink-3">{c.certNo}</dt><dd className="font-mono font-medium">{cert.number}</dd></div>
        </dl>
      </div>
    </div>
  );
}
