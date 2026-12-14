// Lost-energy estimate (ported from the prototype). Always an estimate: kWh a stopped part of the plant would have made.
// Expected yield per day is the company's monthly table (kWh/kWp/day), spread over daylight with a sine profile around
// solar noon in Skopje, so a night-time stop loses nothing and a midday stop loses most.
// Stops are critical faults (from `downtime`): a fault on a position covers that position's kWp; a plant-wide fault
// covers the plant. A stop is not counted again while an ancestor position (or the whole plant) is stopped.

const DAY = 86400000;
const HOUR = 3600000;
// Daylight hours mid-month for Skopje (Jan..Dec); solar noon in UTC (12:00 − 21.4° E ≈ 10:35 UTC).
export const DAYLIGHT_H = [9.4, 10.6, 11.9, 13.3, 14.5, 15.1, 14.8, 13.7, 12.3, 10.9, 9.7, 9.1];
const SOLAR_NOON_UTC_H = 10.58;
export const DEFAULT_YIELD = [1.6, 2.4, 3.6, 4.4, 5.2, 5.8, 6.1, 5.6, 4.4, 3.2, 1.9, 1.4];

// Expected kWh per kWp between two instants (epoch ms).
export function yieldBetween(a: number, b: number, table: number[] = DEFAULT_YIELD) {
  if (!(b > a)) return 0;
  let total = 0;
  for (let d = Math.floor(a / DAY) * DAY; d < b; d += DAY) {
    const m = new Date(d).getUTCMonth();
    const L = DAYLIGHT_H[m] * HOUR;
    const rise = d + SOLAR_NOON_UTC_H * HOUR - L / 2;
    const lo = Math.max(a, rise); const hi = Math.min(b, rise + L);
    if (hi <= lo) continue;
    // ∫ sin(πt/L) dt over [lo, hi], normalised so a full day gives 1.
    total += table[m] * (Math.cos((Math.PI * (lo - rise)) / L) - Math.cos((Math.PI * (hi - rise)) / L)) / 2;
  }
  return total;
}

type Span = [number, number];
export function merge(list: Span[]): Span[] {
  const s = list.filter(([x, y]) => y > x).sort((p, q) => p[0] - q[0]); const out: Span[] = [];
  for (const [x, y] of s) { const last = out.at(-1); if (last && x <= last[1]) last[1] = Math.max(last[1], y); else out.push([x, y]); }
  return out;
}
export function subtract(list: Span[], cut: Span[]): Span[] {
  let cur = list;
  for (const [c0, c1] of cut) cur = cur.flatMap(([x, y]): Span[] => (c1 <= x || c0 >= y ? [[x, y]] : ([[x, Math.min(y, c0)], [Math.max(x, c1), y]] as Span[]).filter(([p, q]) => q > p)));
  return cur;
}

export type DowntimeRow = { fault_id: string; plant_id: string; position_id: string | null; ancestors: string[]; kwp: number; start_at: string; end_at: string | null };
export type PlantLoss = { plantId: string; kwh: number; hours: number; stops: number };

// Lost kWh per plant over [from, to] (epoch ms).
export function lostEnergy(rows: DowntimeRow[], from: number, to: number, table: number[] = DEFAULT_YIELD): PlantLoss[] {
  const clip = (s: Span[]) => s.map(([x, y]): Span => [Math.max(x, from), Math.min(y, to)]).filter(([x, y]) => y > x);
  const span = (r: DowntimeRow): Span => [Date.parse(r.start_at), r.end_at ? Date.parse(r.end_at) : to];
  const byPlant = new Map<string, DowntimeRow[]>();
  for (const r of rows) byPlant.set(r.plant_id, [...(byPlant.get(r.plant_id) ?? []), r]);
  const out: PlantLoss[] = [];
  for (const [plantId, list] of byPlant) {
    const plantWide = merge(clip(list.filter((r) => !r.position_id).map(span)));
    const plantKwp = Math.max(0, ...list.filter((r) => !r.position_id).map((r) => Number(r.kwp) || 0));
    let kwh = plantWide.reduce((sum, [x, y]) => sum + plantKwp * yieldBetween(x, y, table), 0);
    let hours = plantWide.reduce((sum, [x, y]) => sum + (y - x) / HOUR, 0);
    const byPos = new Map<string, DowntimeRow[]>();
    for (const r of list) if (r.position_id) byPos.set(r.position_id, [...(byPos.get(r.position_id) ?? []), r]);
    const posSpans = new Map([...byPos].map(([id, rs]) => [id, merge(clip(rs.map(span)))]));
    for (const [id, rs] of byPos) {
      // Not while the plant or an ancestor position is down.
      const cuts = merge([...plantWide, ...rs[0].ancestors.flatMap((a) => posSpans.get(a) ?? [])]);
      const own = subtract(posSpans.get(id)!, cuts);
      const kwp = Number(rs[0].kwp) || 0;
      kwh += own.reduce((sum, [x, y]) => sum + kwp * yieldBetween(x, y, table), 0);
      hours += own.reduce((sum, [x, y]) => sum + (y - x) / HOUR, 0);
    }
    out.push({ plantId, kwh: Math.round(kwh), hours: Math.round(hours), stops: list.length });
  }
  return out;
}

export const mkdOf = (kwh: number, tariffMkdPerMwh: number) => Math.round((kwh / 1000) * tariffMkdPerMwh);
