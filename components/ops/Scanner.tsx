'use client';
// Camera QR scanner: the browser's BarcodeDetector where it reads QR (Android Chrome), otherwise jsQR (iPhone, Firefox),
// loaded only when the camera starts. A SolarOps link opens the unit / position; anything else is shown as text.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, CameraOff, Loader2 } from 'lucide-react';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type Copy = { start: string; stop: string; starting: string; denied: string; noCamera: string; found: string; hint: string };

export function Scanner({ c, orgId }: { c: Copy; orgId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  const [state, setState] = useState<'idle' | 'starting' | 'on' | 'denied' | 'none'>('idle');
  const [text, setText] = useState<string | null>(null);
  const router = useRouter();

  function stop() {
    if (timer.current) window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setState((s) => (s === 'on' || s === 'starting' ? 'idle' : s));
  }
  useEffect(() => () => stop(), []);

  function handle(value: string) {
    const m = /\/app\/([0-9a-f-]{36})\/(equipment|positions)\/([0-9a-f-]{36})/i.exec(value);
    if (m && m[1].toLowerCase() === orgId.toLowerCase()) { stop(); router.push(`/app/${m[1]}/${m[2]}/${m[3]}`); return true; }
    setText(value);
    return false;
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) { setState('none'); return; }
    setState('starting'); setText(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch { setState('denied'); return; }
    const v = video.current!;
    v.srcObject = stream.current; await v.play();
    let detector: Detector | null = null;
    const BD = (window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
    if (BD && (await BD.getSupportedFormats?.())?.includes('qr_code')) detector = new BD({ formats: ['qr_code'] });
    const jsQR = detector ? null : (await import('jsqr')).default;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    setState('on');
    const tick = async () => {
      if (!stream.current) return;
      try {
        let value: string | null = null;
        if (detector) value = (await detector.detect(v))[0]?.rawValue ?? null;
        else if (v.videoWidth) {
          const w = 640; const h = Math.round((v.videoHeight / v.videoWidth) * w);
          canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h);
          const img = ctx.getImageData(0, 0, w, h);
          value = jsQR!(img.data, w, h, { inversionAttempts: 'attemptBoth' })?.data ?? null;
        }
        if (value && handle(value)) return;
      } catch { /* keep scanning */ }
      timer.current = window.setTimeout(() => void tick(), 150);
    };
    void tick();
  }

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-3xl bg-navy">
        <video ref={video} playsInline muted className={`size-full object-cover ${state === 'on' ? '' : 'opacity-0'}`} />
        {state === 'on' && <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-sun/90 shadow-[0_0_0_999px_rgb(0_0_0/0.35)]"><span className="qr-scan absolute inset-x-3 top-3 h-0.5 rounded bg-sun" /></div>}
        {state !== 'on' && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/80">
            {state === 'starting' ? <Loader2 className="size-8 animate-spin" aria-label={c.starting} /> : <div className="space-y-2"><Camera className="mx-auto size-10" aria-hidden /><p className="text-sm">{state === 'denied' ? c.denied : state === 'none' ? c.noCamera : c.hint}</p></div>}
          </div>
        )}
      </div>
      <div className="flex justify-center">
        {state === 'on' ? <button type="button" className="btn" onClick={stop}><CameraOff className="size-4" aria-hidden />{c.stop}</button>
          : <button type="button" className="btn btn-primary btn-lg" onClick={() => void start()} disabled={state === 'starting'}><Camera className="size-4" aria-hidden />{c.start}</button>}
      </div>
      {text && <p className="notice break-all" role="status">{c.found}: {text}</p>}
    </div>
  );
}
