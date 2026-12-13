'use client';
import dynamic from 'next/dynamic';
import type { Pin } from './LeafletMap';
import { MK_CENTER } from '@/lib/geo';

const LeafletMap = dynamic(() => import('./LeafletMap').then((m) => m.LeafletMap), { ssr: false, loading: () => <div className="h-[60vh] min-h-80 animate-pulse rounded-2xl bg-surface-2" /> });

// All plants with a location, coloured by status; popups carry name, status and links (built on the server, escaped).
export function PlantsMap({ pins, label, attribution }: { pins: Pin[]; label: string; attribution: string }) {
  return <LeafletMap pins={pins} center={MK_CENTER} zoom={7} ariaLabel={label} attribution={attribution} className="h-[60vh] min-h-80" />;
}
