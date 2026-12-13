// Photos and PDFs of one record: thumbnails through short-lived signed links (private bucket), upload for owners and
// technicians, delete for the owner or whoever uploaded the file.
import { FileText, Paperclip, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import type { Lang } from '@/lib/i18n';
import { SubmitButton } from '@/components/SubmitButton';
import { UploadButton } from './UploadButton';
import { deleteAttachment } from './actions';

const T = {
  mk: { title: 'Фотографии и документи', add: 'Додај фотографија / PDF', uploading: 'Се прикачува…', error: 'Прикачувањето не успеа.', none: 'Нема прилози.', del: 'Избриши' },
  en: { title: 'Photos and documents', add: 'Add photo / PDF', uploading: 'Uploading…', error: 'Upload failed.', none: 'No attachments.', del: 'Delete' },
};

export async function Attachments({ orgId, kind, ownerId, lang, canUpload, userId, isOwner, back }: { orgId: string; kind: string; ownerId: string; lang: Lang; canUpload: boolean; userId: string; isOwner: boolean; back: string }) {
  const c = T[lang];
  const supabase = await createClient();
  const { data: rows } = await supabase.from('attachments').select('id, path, mime, created_by').eq('owner_kind', kind).eq('owner_id', ownerId).order('created_at').limit(60);
  const list = rows ?? [];
  const { data: signed } = list.length ? await supabase.storage.from('attachments').createSignedUrls(list.map((r) => r.path), 3600) : { data: [] };
  const url = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return (
    <section className="card p-5" aria-labelledby={`att-${ownerId}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`att-${ownerId}`} className="flex items-center gap-2 font-semibold"><Paperclip className="size-4 text-brand" aria-hidden />{c.title} <span className="tabular text-sm font-normal text-ink-3">{list.length || ''}</span></h2>
        {canUpload && <UploadButton orgId={orgId} kind={kind} ownerId={ownerId} label={c.add} busyLabel={c.uploading} errorLabel={c.error} />}
      </div>
      {list.length ? (
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {list.map((a) => {
            const href = url.get(a.path) ?? undefined;
            return (
              <li key={a.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface-2">
                <a href={href} target="_blank" rel="noopener" className="block size-full">
                  {a.mime.startsWith('image/') && href
                    // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived private URLs: not for the image optimiser
                    ? <img src={href} alt="" loading="lazy" className="size-full object-cover" />
                    : <span className="grid size-full place-items-center text-ink-3"><FileText className="size-8" aria-hidden /><span className="sr-only">PDF</span></span>}
                </a>
                {(isOwner || a.created_by === userId) && (
                  <form action={deleteAttachment} className="absolute top-1 right-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="back" value={back} />
                    <SubmitButton pending="…" className="btn btn-sm btn-danger min-h-8 px-2"><Trash2 className="size-3.5" aria-hidden /><span className="sr-only">{c.del}</span></SubmitButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 text-sm text-ink-3">{c.none}</p>}
    </section>
  );
}
