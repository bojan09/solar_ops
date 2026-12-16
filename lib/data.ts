// Reads through the signed-in user's session: Row Level Security decides what comes back.
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { Role, MembershipStatus } from '@/lib/database.types';

export type MyCompany = { orgId: string; name: string; role: Role; status: MembershipStatus; practice: boolean };

export async function myCompanies(userId: string): Promise<MyCompany[]> {
  const supabase = await createClient();
  const { data: ms } = await supabase.from('memberships').select('org_id, role, status').eq('user_id', userId).neq('status', 'removed');
  if (!ms?.length) return [];
  const { data: orgs } = await supabase.from('organizations').select('id, name, practice').in('id', ms.map((m) => m.org_id));
  const byId = new Map((orgs ?? []).map((o) => [o.id, o]));
  return ms.map((m) => ({ orgId: m.org_id, name: byId.get(m.org_id)?.name ?? '—', role: m.role as Role, status: m.status as MembershipStatus, practice: !!byId.get(m.org_id)?.practice }))
    .sort((a, b) => Number(a.practice) - Number(b.practice) || a.name.localeCompare(b.name));
}

// Cached per request: the layout and the page both ask, the database is asked once.
export const membershipIn = cache(async (orgId: string, userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.from('memberships').select('role, status').eq('org_id', orgId).eq('user_id', userId).maybeSingle();
  return data ? { role: data.role as Role, status: data.status as MembershipStatus } : null;
});

export type Member = { userId: string; role: Role; status: MembershipStatus; joinedVia: string; createdAt: string; name: string | null; email: string | null; phone: string | null };

export async function teamOf(orgId: string): Promise<Member[]> {
  const supabase = await createClient();
  const { data: ms } = await supabase.from('memberships').select('user_id, role, status, joined_via, created_at').eq('org_id', orgId).order('created_at');
  if (!ms?.length) return [];
  const { data: ps } = await supabase.from('profiles').select('id, full_name, email, phone').in('id', ms.map((m) => m.user_id));
  const prof = new Map((ps ?? []).map((p) => [p.id, p]));
  return ms.map((m) => ({ userId: m.user_id, role: m.role as Role, status: m.status as MembershipStatus, joinedVia: m.joined_via, createdAt: m.created_at,
    name: prof.get(m.user_id)?.full_name ?? null, email: prof.get(m.user_id)?.email ?? null, phone: prof.get(m.user_id)?.phone ?? null }));
}

export async function invitationsOf(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('invitations').select('id, kind, role, email, expires_at, max_uses, uses, revoked_at, created_at').eq('org_id', orgId).order('created_at', { ascending: false }).limit(50);
  const now = Date.now();
  return (data ?? []).map((i) => ({ ...i, expired: new Date(i.expires_at).getTime() < now }));
}

// ── Plants ───────────────────────────────────────────────────────────────────────────────────────────────────────
export async function plantsOf(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('plants').select('*').eq('org_id', orgId).order('code');
  return data ?? [];
}

export async function plantIn(orgId: string, plantId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(plantId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('plants').select('*').eq('org_id', orgId).eq('id', plantId).maybeSingle();
  return data;
}

// ── Structure, catalogue, equipment ─────────────────────────────────────────────────────────────────────────────
import type { EquipmentTypeRow, ModelRow, PositionRow, TreeRow, PlantTotals, EquipmentRow, InstallationRow } from '@/lib/database.types';

export async function catalogOf(orgId: string) {
  const supabase = await createClient();
  const [{ data: types }, { data: models }] = await Promise.all([
    supabase.from('equipment_types').select('*').or(`org_id.is.null,org_id.eq.${orgId}`).order('org_id', { nullsFirst: true }).order('name'),
    supabase.from('equipment_models').select('*').eq('org_id', orgId).order('manufacturer').order('model'),
  ]);
  return { types: (types ?? []) as EquipmentTypeRow[], models: (models ?? []) as ModelRow[] };
}

export async function plantStructure(plantId: string) {
  const supabase = await createClient();
  const [{ data: tree }, { data: totals }] = await Promise.all([
    supabase.rpc('plant_tree', { p_plant: plantId }),
    supabase.rpc('plant_totals', { p_plant: plantId }),
  ]);
  return { tree: (tree ?? []) as TreeRow[], totals: ((totals ?? [])[0] ?? null) as PlantTotals | null };
}

export async function positionIn(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: pos } = await supabase.from('positions').select('*').eq('org_id', orgId).eq('id', id).maybeSingle();
  if (!pos) return null;
  // Path: walk up the (shallow, ≤ 5 levels) tree.
  const path: PositionRow[] = [];
  let parent = pos.parent_id;
  while (parent && path.length < 6) {
    const { data: p } = await supabase.from('positions').select('*').eq('id', parent).maybeSingle();
    if (!p) break;
    path.unshift(p as PositionRow);
    parent = p.parent_id;
  }
  const [{ data: plant }, { data: children }, { data: history }] = await Promise.all([
    supabase.from('plants').select('id, code, name').eq('id', pos.plant_id).maybeSingle(),
    supabase.from('positions').select('*').eq('parent_id', id).order('sort_key').order('code').limit(1000),
    supabase.from('installations').select('*, equipment(id, serial, asset_code, condition, lifecycle, equipment_models(manufacturer, model))').eq('position_id', id).order('installed_at', { ascending: false }).limit(100),
  ]);
  return { pos: pos as PositionRow, path, plant, children: (children ?? []) as PositionRow[], history: (history ?? []) as unknown as HistoryRow[] };
}
export type HistoryRow = InstallationRow & { equipment: { id: string; serial: string | null; asset_code: string | null; condition: string; lifecycle: string; equipment_models: { manufacturer: string; model: string } | null } | null };

export type UnitListRow = EquipmentRow & { equipment_models: { manufacturer: string; model: string; type_id: string } | null; installations: { position_id: string; removed_at: string | null; positions: { code: string; plant_id: string } | null }[] };

export async function unitsOf(orgId: string, opts: { q?: string; type?: string; lifecycle?: string; page?: number; size?: number; free?: boolean }) {
  const supabase = await createClient();
  const size = opts.size ?? 50; const page = Math.max(1, opts.page ?? 1);
  let query = supabase.from('equipment')
    .select('*, equipment_models!inner(manufacturer, model, type_id), installations(position_id, removed_at, positions(code, plant_id))', { count: 'exact' })
    .eq('org_id', orgId).is('installations.removed_at', null);
  if (opts.type) query = query.eq('equipment_models.type_id', opts.type);
  if (opts.lifecycle) query = query.eq('lifecycle', opts.lifecycle);
  if (opts.free) query = query.in('lifecycle', ['registered', 'removed']);
  if (opts.q) {
    const q = opts.q.replace(/[,%()*]/g, ' ').trim();
    if (q) query = query.or(`serial.ilike.%${q}%,asset_code.ilike.%${q}%`);
  }
  const { data, count } = await query.order('created_at', { ascending: false }).range((page - 1) * size, page * size - 1);
  return { rows: (data ?? []) as unknown as UnitListRow[], count: count ?? 0, page, size };
}

export async function unitIn(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: unit } = await supabase.from('equipment').select('*, equipment_models(*, equipment_types(*))').eq('org_id', orgId).eq('id', id).maybeSingle();
  if (!unit) return null;
  const { data: history } = await supabase.from('installations').select('*, positions(id, code, kind, plant_id, plants(code, name))').eq('equipment_id', id).order('installed_at', { ascending: false }).limit(100);
  return { unit: unit as unknown as EquipmentRow & { equipment_models: ModelRow & { equipment_types: EquipmentTypeRow } }, history: (history ?? []) as unknown as (InstallationRow & { positions: { id: string; code: string; kind: string; plant_id: string; plants: { code: string; name: string } | null } | null })[] };
}

// ── Contacts ─────────────────────────────────────────────────────────────────────────────────────────────────────
import type { ContactRow } from '@/lib/database.types';
const KIND_ORDER = ['dso', 'emergency', 'insurer', 'landowner', 'security', 'cleaning', 'service', 'supplier', 'authority', 'other'];
// Emergency first, then contacts of this plant, then by kind and name.
export async function contactsOf(orgId: string, plantId?: string) {
  const supabase = await createClient();
  let q = supabase.from('contacts').select('*').eq('org_id', orgId).is('archived_at', null);
  if (plantId) q = q.or(`plant_ids.eq.{},plant_ids.cs.{${plantId}}`);
  const { data } = await q.limit(500);
  return ((data ?? []) as ContactRow[]).sort((a, b) => Number(b.emergency) - Number(a.emergency)
    || (plantId ? Number(b.plant_ids.length > 0) - Number(a.plant_ids.length > 0) : 0)
    || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name));
}

// ── Operations ───────────────────────────────────────────────────────────────────────────────────────────────────
import type { FaultRow, WorkOrderRow, WoEventRow } from '@/lib/database.types';
export type FaultListRow = FaultRow & { plants: { code: string; name: string } | null; positions: { code: string } | null; work_orders: { number: string } | null };
export type OrderListRow = WorkOrderRow & { plants: { code: string; name: string } | null; positions: { code: string } | null };
export const ACTIVE_WO = ['open', 'assigned', 'accepted', 'in_progress', 'paused', 'completed'];

export async function faultsOf(orgId: string, opts: { status?: string; plant?: string; limit?: number } = {}) {
  const supabase = await createClient();
  let q = supabase.from('faults').select('*, plants(code, name), positions(code), work_orders!faults_work_order_fkey(number)').eq('org_id', orgId);
  if (opts.status === 'open') q = q.in('status', ['new', 'triaged']);
  else if (opts.status) q = q.eq('status', opts.status);
  if (opts.plant) q = q.eq('plant_id', opts.plant);
  const { data } = await q.order('reported_at', { ascending: false }).limit(opts.limit ?? 200);
  return (data ?? []) as unknown as FaultListRow[];
}

export async function faultIn(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('faults').select('*, plants(code, name), positions(code), work_orders!faults_work_order_fkey(number)').eq('org_id', orgId).eq('id', id).maybeSingle();
  return data as unknown as FaultListRow | null;
}

// Work-order columns readable by members (the loss in денари is Owner-only: woMoney).
export const WO_COLS = 'id, org_id, number, plant_id, position_id, equipment_id, type, title, description, priority, status, assignee_id, due_date, est_kwp, est_loss_kwh, started_at, completed_at, closed_at, completion_note, created_at, created_by, updated_at';

export async function ordersOf(orgId: string, opts: { filter?: 'active' | 'mine' | 'done' | 'all'; userId?: string; plant?: string; limit?: number } = {}) {
  const supabase = await createClient();
  let q = supabase.from('work_orders').select(`${WO_COLS}, plants(code, name), positions(code)`).eq('org_id', orgId);
  const f = opts.filter ?? 'active';
  if (f === 'active') q = q.in('status', ACTIVE_WO);
  if (f === 'done') q = q.in('status', ['closed', 'cancelled']);
  if (f === 'mine' && opts.userId) q = q.eq('assignee_id', opts.userId).in('status', ['assigned', 'accepted', 'in_progress', 'paused']);
  if (opts.plant) q = q.eq('plant_id', opts.plant);
  const { data } = await q.order('due_date', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false }).limit(opts.limit ?? 200);
  const pri = ['critical', 'high', 'medium', 'low'];
  return ((data ?? []) as unknown as OrderListRow[]).sort((a, b) => (f === 'done' ? 0 : pri.indexOf(a.priority) - pri.indexOf(b.priority)) || String(a.due_date).localeCompare(String(b.due_date)));
}

export async function orderIn(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: wo } = await supabase.from('work_orders').select(`${WO_COLS}, plants(code, name), positions(code), equipment(id, serial, equipment_models(manufacturer, model))`).eq('org_id', orgId).eq('id', id).maybeSingle();
  if (!wo) return null;
  const [{ data: events }, { data: faults }] = await Promise.all([
    supabase.from('wo_events').select('*').eq('work_order_id', id).order('at'),
    supabase.from('faults').select('id, number, title, severity, status').eq('work_order_id', id),
  ]);
  return { wo: wo as unknown as OrderListRow & { equipment: { id: string; serial: string | null; equipment_models: { manufacturer: string; model: string } | null } | null }, events: (events ?? []) as WoEventRow[], faults: (faults ?? []) as Pick<FaultRow, 'id' | 'number' | 'title' | 'severity' | 'status'>[] };
}

type Thresholds = { medium: number; high: number; critical: number };
// Company settings. Money (energy price, priority thresholds) only for Owners; null for everyone else.
export const settingsOf = cache(async (orgId: string) => {
  const supabase = await createClient();
  const [{ data }, money] = await Promise.all([
    supabase.from('org_settings').select('alarm_auto_fault, yield_kwh_kwp_day').eq('org_id', orgId).maybeSingle(),
    supabase.rpc('org_money', { p_org: orgId }),
  ]);
  const m = (money.error ? null : money.data) as { tariff: number | null; thresholds: Thresholds | null } | null;
  return {
    tariff: m ? Number(m.tariff ?? 5500) : null,
    thresholds: m ? (m.thresholds ?? { medium: 2000, high: 10000, critical: 40000 }) : null,
    alarmAutoFault: data?.alarm_auto_fault ?? ['critical', 'major'],
    yieldTable: (data?.yield_kwh_kwp_day ?? [1.6, 2.4, 3.6, 4.4, 5.2, 5.8, 6.1, 5.6, 4.4, 3.2, 1.9, 1.4]).map(Number),
  };
});

// A work order's estimated loss in денари (Owner only; null for everyone else).
export async function woMoney(orgId: string, woId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('wo_money', { p_org: orgId, p_wo: woId });
  return error || !data?.length ? null : (data[0].est_loss_mkd as number | null);
}

// Display names for people (assignees, reporters, timeline actors) of one company.
export async function peopleOf(orgId: string) {
  const team = await teamOf(orgId);
  return new Map(team.map((m) => [m.userId, m.name || m.email || '—']));
}

// ── Alarms ───────────────────────────────────────────────────────────────────────────────────────────────────────
import type { AlarmRow } from '@/lib/database.types';
export type AlarmListRow = AlarmRow & { plants: { code: string } | null; positions: { code: string } | null; faults: { number: string } | null };
export const ALARM_PAGE = 50;

// view: review (waiting), active (not cleared, not dismissed), cleared, all.
export async function alarmsOf(orgId: string, opts: { view?: string; severity?: string; plant?: string; page?: number } = {}) {
  const supabase = await createClient();
  let q = supabase.from('alarms').select('*, plants(code), positions(code), faults(number)', { count: 'exact' }).eq('org_id', orgId);
  const v = opts.view ?? 'review';
  if (v === 'review') q = q.eq('status', 'review');
  if (v === 'active') q = q.is('cleared_at', null).neq('status', 'dismissed');
  if (v === 'cleared') q = q.not('cleared_at', 'is', null);
  if (opts.severity) q = q.eq('severity', opts.severity as AlarmRow['severity']);
  if (opts.plant) q = q.eq('plant_id', opts.plant);
  const page = Math.max(1, opts.page ?? 1);
  const { data, count } = await q.order('occurred_at', { ascending: false }).range((page - 1) * ALARM_PAGE, page * ALARM_PAGE - 1);
  return { rows: (data ?? []) as unknown as AlarmListRow[], total: count ?? 0 };
}

export async function alarmCounts(orgId: string) {
  const supabase = await createClient();
  const head = (f: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => f(base()).then((r) => r.count ?? 0);
  const base = () => supabase.from('alarms').select('id', { count: 'exact', head: true }).eq('org_id', orgId);
  const [review, active, cleared, all] = await Promise.all([
    head((q) => q.eq('status', 'review')), head((q) => q.is('cleared_at', null).neq('status', 'dismissed')), head((q) => q.not('cleared_at', 'is', null)), head((q) => q),
  ]);
  return { review, active, cleared, all } as Record<string, number>;
}

// Inverters and devices of a plant (to tie an alarm from an unknown device).
export async function devicePositions(plantIds: string[]) {
  if (!plantIds.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.from('positions').select('id, plant_id, code, name').in('plant_id', plantIds).in('kind', ['inverter', 'device']).is('decommissioned_at', null).order('code').limit(2000);
  return (data ?? []) as { id: string; plant_id: string; code: string; name: string | null }[];
}

// ── Production, lost energy, deadlines ───────────────────────────────────────────────────────────────────────────
import type { DeadlineRow } from '@/lib/database.types';
export type Period = 'month' | 'last30' | 'prev' | 'year';
export const PERIODS: Period[] = ['month', 'last30', 'prev', 'year'];

// Calendar dates (YYYY-MM-DD) in plant time; `today` comes from todayIso().
export function periodRange(p: Period, today: string) {
  const [y, m] = today.split('-').map(Number);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (p === 'last30') return { from: iso(new Date(Date.parse(today) - 29 * 86400000)), to: today };
  if (p === 'prev') return { from: iso(new Date(Date.UTC(y, m - 2, 1))), to: iso(new Date(Date.UTC(y, m - 1, 0))) };
  if (p === 'year') return { from: `${y}-01-01`, to: today };
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export async function performanceOf(orgId: string, from: string, to: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc('plant_performance', { p_org: orgId, p_from: from, p_to: to });
  return (data ?? []).map((r) => ({ ...r, kwp: Number(r.kwp), actual_kwh: Number(r.actual_kwh), expected_kwh: Number(r.expected_kwh), ratio: r.ratio === null ? null : Number(r.ratio), expected_period_kwh: Number(r.expected_period_kwh) }));
}

export async function dailyOf(plantId: string, from: string, to: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('production_daily').select('day, kwh, source').eq('plant_id', plantId).gte('day', from).lte('day', to).order('day').limit(400);
  return (data ?? []).map((r) => ({ day: r.day, kwh: Number(r.kwh), source: r.source }));
}

// Company-wide daily totals (all plants), for the overview chart: day → kWh, and which plants reported in the window.
export async function orgDailyOf(orgId: string, from: string, to: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('production_daily').select('day, kwh, plant_id').eq('org_id', orgId).gte('day', from).lte('day', to).limit(20000);
  const byDay = new Map<string, number>(); const plants = new Set<string>();
  for (const r of data ?? []) { byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(r.kwh)); plants.add(r.plant_id); }
  return { byDay, plants };
}

export async function downtimeOf(orgId: string, fromIso: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc('downtime', { p_org: orgId, p_from: fromIso });
  return (data ?? []).map((r) => ({ ...r, kwp: Number(r.kwp) }));
}

export async function deadlinesOf(orgId: string, includeDone = false) {
  const supabase = await createClient();
  let q = supabase.from('deadlines').select('*, plants(code, name)').eq('org_id', orgId);
  if (!includeDone) q = q.is('done_at', null);
  const { data } = await q.order('due_date').limit(500);
  return (data ?? []) as unknown as (DeadlineRow & { plants: { code: string; name: string } | null })[];
}

export async function warrantiesOf(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc('warranty_deadlines', { p_org: orgId, p_grace_days: 30 });
  return data ?? [];
}

// ── Notifications ────────────────────────────────────────────────────────────────────────────────────────────────
import type { NotificationRow } from '@/lib/database.types';
export async function notificationsOf(orgId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('notifications').select('*').eq('org_id', orgId).eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
  return (data ?? []) as NotificationRow[];
}
export async function unreadCount(orgId: string, userId: string) {
  const supabase = await createClient();
  const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('org_id', orgId).eq('user_id', userId).is('read_at', null);
  return count ?? 0;
}
