'use client';
// Owner sets a plant's location: tap the map or drag the pin, paste coordinates / a map link, search an address
// (OpenStreetMap Nominatim, only on an explicit press and at most once per second), or use the phone's location.
// The chosen point is posted with the surrounding form through hidden lat/lng inputs.
import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { inMacedonia, MK_CENTER, parseCoordinates, type LatLng } from '@/lib/geo';
import type { PlantsCopy } from '@/lib/copy/plants';

const LeafletMap = dynamic(() => import('./LeafletMap').then((m) => m.LeafletMap), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-2xl bg-surface-2 sm:h-80" /> });

type Hit = { lat: string; lon: string; display_name: string };

export function LocationPicker({ c, initial, attribution }: { c: PlantsCopy['pick']; initial: LatLng | null; attribution: string }) {
  const [point, setPoint] = useState<LatLng | null>(initial);
  const [focus, setFocus] = useState<{ lat: number; lng: number; seq: number } | null>(null);
  const [paste, setPaste] = useState('');
  const [pasteErr, setPasteErr] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const seq = useRef(0);

  const set = (p: LatLng, move = true) => {
    const r = { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
    setPoint(r);
    if (move) setFocus({ ...r, seq: ++seq.current });
  };

  async function search() {
    const query = q.trim();
    if (query.length < 3 || busy) return;
    const wait = 1000 - (Date.now() - last.current);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last.current = Date.now();
    setBusy(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}&accept-language=${document.documentElement.lang || 'mk'}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      setHits(res.ok ? ((await res.json()) as Hit[]) : []);
    } catch { setHits([]); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="lat" value={point?.lat ?? ''} />
      <input type="hidden" name="lng" value={point?.lng ?? ''} />
      <LeafletMap
        ariaLabel={c.title}
        attribution={attribution}
        className="h-72 sm:h-80"
        center={point ?? MK_CENTER}
        zoom={point ? 14 : 7}
        fit={false}
        pins={point ? [{ id: 'p', ...point, label: c.current, color: '#f5a524', draggable: true }] : []}
        onMapClick={(p) => set(p, false)}
        onPinDrag={(_, p) => set(p, false)}
        focus={focus}
      />
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
        <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-sun-strong" aria-hidden />{point ? <span className="tabular">{point.lat.toFixed(6)}, {point.lng.toFixed(6)}</span> : c.tapHint}</span>
        {point && <button type="button" className="inline-flex min-h-9 items-center gap-1 text-danger" onClick={() => setPoint(null)}><X className="size-3.5" aria-hidden />{c.clear}</button>}
      </p>
      {point && !inMacedonia(point) && <p className="notice" role="status">{c.outside}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="loc-paste">{c.paste}</label>
          <div className="flex gap-2">
            <input id="loc-paste" className="input" value={paste} placeholder={c.pastePh} onChange={(e) => { setPaste(e.target.value); setPasteErr(false); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const p = parseCoordinates(paste); if (p) set(p); else setPasteErr(true); } }} />
            <button type="button" className="btn" onClick={() => { const p = parseCoordinates(paste); if (p) set(p); else setPasteErr(true); }}>{c.use}</button>
          </div>
          {pasteErr && <p className="mt-1.5 text-sm text-danger" role="alert">{c.bad}</p>}
        </div>
        <div>
          <label className="label" htmlFor="loc-search">{c.search}</label>
          <div className="flex gap-2">
            <input id="loc-search" className="input" value={q} placeholder={c.searchPh} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }} />
            <button type="button" className="btn" onClick={() => void search()} disabled={busy} aria-busy={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}{c.find}
            </button>
          </div>
          {hits && (hits.length ? (
            <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {hits.map((h) => (
                <li key={`${h.lat},${h.lon}`}>
                  <button type="button" className="w-full px-3 py-2.5 text-left text-sm hover:bg-surface-2" onClick={() => { set({ lat: Number(h.lat), lng: Number(h.lon) }); setHits(null); }}>{h.display_name}</button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-1.5 text-sm text-ink-3">{c.noResults}</p>)}
          <p className="mt-1.5 text-xs text-ink-3">{c.searchNote}</p>
        </div>
      </div>
      <button type="button" className="btn btn-sm" onClick={() => navigator.geolocation?.getCurrentPosition((pos) => set({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => undefined, { enableHighAccuracy: true, timeout: 10000 })}>
        <Crosshair className="size-3.5" aria-hidden />{c.myLocation}
      </button>
    </div>
  );
}
