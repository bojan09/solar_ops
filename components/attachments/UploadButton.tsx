'use client';
// Add photos (camera or gallery) or a PDF to a record. Photos are shrunk in the browser (max 1600 px, JPEG) before
// upload to save mobile data; files go straight to the private Storage bucket, then a row records them.
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const MAX_SIDE = 1600;
const MAX_BYTES = 10 * 1024 * 1024;

async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82));
  return blob && blob.size < file.size ? blob : file;
}

export function UploadButton({ orgId, kind, ownerId, label, busyLabel, errorLabel }: { orgId: string; kind: string; ownerId: string; label: string; busyLabel: string; errorLabel: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setErr(false);
    const sb = createClient();
    try {
      for (const f of Array.from(files).slice(0, 10)) {
        const blob = await shrink(f);
        if (blob.size > MAX_BYTES) throw new Error('too_large');
        const mime = blob.type || f.type;
        const ext = mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const path = `${orgId}/${kind}/${ownerId}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from('attachments').upload(path, blob, { contentType: mime, upsert: false });
        if (up.error) throw up.error;
        const row = await sb.from('attachments').insert({ org_id: orgId, owner_kind: kind, owner_id: ownerId, path, mime, size_bytes: blob.size });
        if (row.error) { await sb.storage.from('attachments').remove([path]); throw row.error; }
      }
      router.refresh();
    } catch { setErr(true); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept="image/*,application/pdf" multiple className="sr-only" id={`up-${ownerId}`} onChange={(e) => void onFiles(e.target.files)} disabled={busy} />
      <label htmlFor={`up-${ownerId}`} className={`btn btn-sm ${busy ? 'pointer-events-none opacity-60' : ''}`} aria-busy={busy}>
        {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Camera className="size-3.5" aria-hidden />}{busy ? busyLabel : label}
      </label>
      {err && <span className="text-sm text-danger" role="alert">{errorLabel}</span>}
    </div>
  );
}
