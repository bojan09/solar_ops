'use client';
// Thin Leaflet wrapper: loads Leaflet only in the browser (on demand), OpenStreetMap tiles, custom div-icon pins
// (no image assets). Used by the plants map and the location picker.
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type * as Leaflet from 'leaflet';

export type Pin = { id: string; lat: number; lng: number; label: string; color: string; popup?: string; draggable?: boolean };

type Props = {
  pins: Pin[];
  center: { lat: number; lng: number };
  zoom?: number;
  className?: string;
  ariaLabel: string;
  attribution: string;
  fit?: boolean;
  onMapClick?: (p: { lat: number; lng: number }) => void;
  onPinDrag?: (id: string, p: { lat: number; lng: number }) => void;
  focus?: { lat: number; lng: number; zoom?: number; seq: number } | null;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function pinIcon(L: typeof Leaflet, pin: Pin) {
  return L.divIcon({
    className: 'so-pin',
    html: `<span style="--c:${pin.color}" class="so-pin-dot"></span><span class="so-pin-label">${esc(pin.label)}</span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

export function LeafletMap({ pins, center, zoom = 8, className = '', ariaLabel, attribution, fit = true, onMapClick, onPinDrag, focus }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const handlers = useRef({ onMapClick, onPinDrag });
  useEffect(() => { handlers.current = { onMapClick, onPinDrag }; });

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mod = (await import('leaflet')).default;
      if (cancelled || !el.current || map.current) return;
      L.current = mod;
      const m = mod.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([center.lat, center.lng], zoom);
      m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      mod.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution }).addTo(m);
      m.on('click', (e: Leaflet.LeafletMouseEvent) => handlers.current.onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
      m.on('focus', () => m.scrollWheelZoom.enable());
      m.on('blur', () => m.scrollWheelZoom.disable());
      map.current = m;
      layer.current = mod.layerGroup().addTo(m);
      drawPins(true);
    })();
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawPins(first = false) {
    const mod = L.current; const m = map.current; const lg = layer.current;
    if (!mod || !m || !lg) return;
    lg.clearLayers();
    for (const p of pins) {
      const mk = mod.marker([p.lat, p.lng], { icon: pinIcon(mod, p), draggable: !!p.draggable, keyboard: true, title: p.label, riseOnHover: true });
      if (p.popup) mk.bindPopup(p.popup);
      if (p.draggable) mk.on('dragend', () => { const ll = mk.getLatLng(); handlers.current.onPinDrag?.(p.id, { lat: ll.lat, lng: ll.lng }); });
      mk.addTo(lg);
    }
    if (fit && first && pins.length > 1) m.fitBounds(mod.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number])), { padding: [36, 36], maxZoom: 13 });
    else if (fit && first && pins.length === 1) m.setView([pins[0].lat, pins[0].lng], Math.max(zoom, 13));
  }

  // Redraw when pins change.
  useEffect(() => {
    drawPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins]);
  // Programmatic focus (search result, pasted coordinates, my location).
  useEffect(() => { if (focus && map.current) map.current.setView([focus.lat, focus.lng], focus.zoom ?? 15); }, [focus]);

  return <div ref={el} role="region" aria-label={ariaLabel} tabIndex={0} className={`isolate overflow-hidden rounded-2xl border border-line bg-surface-2 ${className}`} />;
}
