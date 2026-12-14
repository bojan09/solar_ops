'use client';
// Daily production (bars, one series) against expected (dashed reference line, named at its end). Hover or keyboard
// focus on a day shows a tooltip; a table view carries the same numbers. Marks follow the dataviz rules: bars ≤ 24px,
// 4px rounded data end, square at the baseline, hairline grid, reference line 1.5px dashed in secondary ink.
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatNumber } from '@/lib/format';

export type DayPoint = { day: string; kwh: number | null; expected: number };
type Props = { points: DayPoint[]; lang: 'mk' | 'en'; labels: { actual: string; expected: string; noData: string; table: string; day: string; ratio: string }; title: string };

const H = 260;
// Laid out at the container's real width (text stays 11px); narrow screens put the reference label inside the plot.
const padFor = (w: number) => (w < 480 ? { l: 40, r: 8, t: 28, b: 28 } : { l: 44, r: 92, t: 16, b: 28 });

function niceMax(v: number) {
  if (v <= 0) return 10;
  const p = 10 ** Math.floor(Math.log10(v)); const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function ProductionChart({ points, lang, labels, title }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const fmt = (n: number) => formatNumber(Math.round(n), lang);
  const top = useMemo(() => niceMax(Math.max(1, ...points.map((p) => Math.max(p.kwh ?? 0, p.expected))) * 1.05), [points]);
  // The left margin fits the widest tick label (11px text ≈ 6.6px a character), so "10.000" is never cut.
  const labelW = Math.ceil(formatNumber(top, lang).length * 6.6) + 12;
  const PAD = { ...padFor(W), l: Math.max(padFor(W).l, labelW) }; const narrow = W < 480;
  const { band, barW, x, y, ticks, refPath, lastRef } = useMemo(() => {
    const P = { ...padFor(W), l: Math.max(padFor(W).l, labelW) };
    const iw = W - P.l - P.r; const ih = H - P.t - P.b;
    const band = iw / Math.max(points.length, 1);
    const barW = Math.min(24, Math.max(2, band - 2));
    const x = (i: number) => P.l + i * band + band / 2;
    const y = (v: number) => P.t + ih - (v / top) * ih;
    const ticks = [0, top / 4, top / 2, (3 * top) / 4, top];
    // Step line: expected can change at a month boundary.
    let d = '';
    points.forEach((p, i) => { const x0 = P.l + i * band; const yy = y(p.expected); d += `${i === 0 ? 'M' : 'L'}${x0},${yy} L${x0 + band},${yy} `; });
    return { band, barW, x, y, ticks, refPath: d.trim(), lastRef: points.at(-1)?.expected ?? 0 };
  }, [points, W, top, labelW]);
  const base = y(0);
  const bar = (i: number, v: number) => {
    const h = Math.max(0, base - y(v)); const r = Math.min(4, h, barW / 2); const x0 = x(i) - barW / 2;
    return `M${x0},${base} L${x0},${base - h + r} Q${x0},${base - h} ${x0 + r},${base - h} L${x0 + barW - r},${base - h} Q${x0 + barW},${base - h} ${x0 + barW},${base - h + r} L${x0 + barW},${base} Z`;
  };
  const labelEvery = Math.max(1, Math.ceil(44 / band));
  const hp = hover === null ? null : points[hover];
  const dayLabel = (s: string) => `${Number(s.slice(8, 10))}.${Number(s.slice(5, 7))}.`;

  return (
    <figure className="flex flex-col gap-3">
      <div ref={wrap} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
              <text x={PAD.l - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular">{fmt(t)}</text>
            </g>
          ))}
          {points.map((p, i) => p.kwh !== null && p.kwh > 0 && (
            <path key={p.day} d={bar(i, p.kwh)} fill="var(--brand)" opacity={hover === null || hover === i ? 1 : 0.45} />
          ))}
          {points.map((p, i) => p.kwh === null && (
            <circle key={`n${p.day}`} cx={x(i)} cy={base - 3} r={1.5} fill="var(--ink-3)" />
          ))}
          <path d={refPath} fill="none" stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="6 4" />
          {narrow
            ? <g>
                <text x={PAD.l + 24} y={12} className="fill-ink-2 text-[11px]">{labels.expected} <tspan className="fill-ink-3 tabular">{fmt(lastRef)} kWh</tspan></text>
                <line x1={PAD.l} x2={PAD.l + 18} y1={8} y2={8} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="6 4" />
              </g>
            : <><text x={W - PAD.r + 6} y={y(lastRef)} dy="0.32em" className="fill-ink-2 text-[11px]">{labels.expected}</text>
              <text x={W - PAD.r + 6} y={y(lastRef)} dy="1.5em" className="fill-ink-3 text-[11px] tabular">{fmt(lastRef)} kWh</text></>}
          {points.map((p, i) => i % labelEvery === 0 && (
            <text key={`x${p.day}`} x={x(i)} y={H - 8} textAnchor="middle" className="fill-ink-3 text-[11px] tabular">{dayLabel(p.day)}</text>
          ))}
          {points.map((p, i) => (
            <rect key={`h${p.day}`} x={PAD.l + i * band} y={PAD.t} width={band} height={base - PAD.t} fill="transparent" tabIndex={0}
              aria-label={`${dayLabel(p.day)}: ${p.kwh === null ? labels.noData : `${fmt(p.kwh)} kWh`}, ${labels.expected} ${fmt(p.expected)} kWh`}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className="outline-none focus-visible:stroke-brand" />
          ))}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={base} stroke="var(--ink-3)" strokeWidth={1} opacity={0.4} pointerEvents="none" />}
        </svg>
        {hp && (
          <div className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-lg"
            style={{ left: `clamp(0px, calc(${(x(hover!) / W) * 100}% - 80px), calc(100% - 170px))` }} role="status">
            <p className="font-semibold tabular">{dayLabel(hp.day)}</p>
            <p className="flex flex-wrap items-center gap-x-2"><span className="inline-block size-2.5 rounded-sm bg-brand" aria-hidden />{labels.actual}: <span className="tabular whitespace-nowrap font-medium">{hp.kwh === null ? labels.noData : `${fmt(hp.kwh)} kWh`}</span></p>
            <p className="text-ink-2">{labels.expected}: <span className="tabular">{fmt(hp.expected)} kWh</span></p>
            {hp.kwh !== null && hp.expected > 0 && <p className="text-ink-2">{labels.ratio}: <span className="tabular">{Math.round((hp.kwh / hp.expected) * 100)}%</span></p>}
          </div>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-ink-2">{labels.table}</summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-surface-2 text-xs text-ink-3"><tr><th className="px-3 py-2">{labels.day}</th><th className="px-3 py-2 text-right">{labels.actual} (kWh)</th><th className="px-3 py-2 text-right">{labels.expected} (kWh)</th></tr></thead>
            <tbody className="divide-y divide-line">
              {points.map((p) => <tr key={p.day}><td className="tabular px-3 py-1.5">{p.day}</td><td className="tabular px-3 py-1.5 text-right">{p.kwh === null ? '—' : fmt(p.kwh)}</td><td className="tabular px-3 py-1.5 text-right">{fmt(p.expected)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </details>
      <figcaption className="sr-only">{title}</figcaption>
    </figure>
  );
}
