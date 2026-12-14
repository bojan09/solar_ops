// Small dashboard figures (server-rendered, no client JS). Dataviz rules: the sparkline is a 2px line in the
// de-emphasis hue with the latest point in the accent (r 4 + 2px surface ring); the segmented bar is the thin form
// (8px, fully rounded ends, 2px surface gaps, no text on it) with the names and counts in the list beside it, so
// colour never carries meaning alone. Text always uses ink tokens.
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

// Stretches to its container: the line scales with the tile (stroke stays 2px), the end dot is placed in CSS so it
// stays round.
export function Sparkline({ values, label }: { values: (number | null)[]; label: string }) {
  const H = 36; const P = 5;
  const nums = values.map((v) => v ?? 0);
  const max = Math.max(...nums, 1);
  const xp = (i: number) => (i * 100) / Math.max(values.length - 1, 1);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const d = nums.map((v, i) => `${i ? 'L' : 'M'}${xp(i).toFixed(2)},${y(v).toFixed(1)}`).join('');
  const last = nums.length - 1;
  return (
    <div className="relative h-9 w-full" role="img" aria-label={label}>
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <path d={d} fill="none" stroke="var(--viz-muted)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {last >= 0 && <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand" style={{ left: `${xp(last)}%`, top: `${y(nums[last])}px` }} aria-hidden />}
    </div>
  );
}

export type Part = { key: string; label: string; value: number; color: string };

export function SegmentBar({ parts, label }: { parts: Part[]; label: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const shown = parts.filter((p) => p.value > 0);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}>
        {total > 0 && shown.map((p) => <span key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: p.value, flexBasis: 0, background: p.color }} />)}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden>
        {parts.map((p) => (
          <li key={p.key} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: p.color }} />{p.label}<span className="font-semibold text-ink">{p.value}</span></li>
        ))}
      </ul>
    </div>
  );
}

// KPI tile: label on top (never truncated), the value large in proportional figures, one line of context, then an
// optional figure beside the value (aside) or below it (children). The whole tile is the link.
export function StatTile({ href, Icon, label, value, unit, context, tone = 'text-ink-3', aside, children, delay = 0 }: {
  href: string; Icon: LucideIcon; label: string; value: string; unit?: string; context?: string; tone?: string; aside?: React.ReactNode; children?: React.ReactNode; delay?: number;
}) {
  return (
    <Link href={href} className="card card-hover animate-rise group flex h-full flex-col gap-3 p-5" style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-ink-2">{label}</span>
        <Icon className={`size-4 shrink-0 ${tone}`} aria-hidden />
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-3xl leading-none font-semibold tracking-tight">{value}{unit && <span className="ml-1 text-base font-medium text-ink-3">{unit}</span>}</p>
          {context && <p className="mt-2 text-xs text-ink-3">{context}</p>}
        </div>
        {aside}
      </div>
      {children && <div className="mt-auto">{children}</div>}
    </Link>
  );
}

// Share of expected as a meter: the fill carries the state (≥ 90 % accent, ≥ 75 % warning, else critical) and the
// track is a lighter step of the same family; the percentage next to it stays in ink.
export function meterTone(r: number) {
  return r >= 0.9 ? { fill: 'var(--brand)', track: 'var(--brand-soft)' } : r >= 0.75 ? { fill: 'var(--viz-warning)', track: 'var(--warn-soft)' } : { fill: 'var(--viz-critical)', track: 'var(--danger-soft)' };
}
export function Meter({ ratio, className = 'flex-1' }: { ratio: number; className?: string }) {
  const t = meterTone(ratio);
  return (
    <span className={`block h-1.5 overflow-hidden rounded-full ${className}`} style={{ background: t.track }} aria-hidden>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(ratio, 1) * 100}%`, background: t.fill }} />
    </span>
  );
}
