// Company data export (Owner): everything the company has, as one JSON file (photos are listed, not included).
// Reads go through the Owner's own session, so RLS applies; large tables are read in pages.
import { NextResponse } from 'next/server';
import { createClient, currentUser } from '@/lib/supabase/server';
import { membershipIn, WO_COLS } from '@/lib/data';

const TABLES = ['plants', 'positions', 'equipment_types', 'equipment_models', 'equipment', 'installations', 'contacts', 'faults', 'work_orders', 'wo_events',
  'attachments', 'alarms', 'production_daily', 'deadlines', 'org_settings',
  'academy_progress', 'academy_attempts', 'academy_assignments', 'academy_certificates'] as const;
const PAGE = 1000;
// Money columns are not readable directly (Owner-only through org_money / wo_money); they are merged back below.
const COLS: Partial<Record<(typeof TABLES)[number], string>> = {
  work_orders: WO_COLS,
  org_settings: 'org_id, fault_counter, wo_counter, updated_at, updated_by, alarm_auto_fault, yield_kwh_kwp_day',
};

export async function GET(_req: Request, { params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const user = await currentUser();
  if (!user || (await membershipIn(orgId, user.id))?.role !== 'owner') return new NextResponse('forbidden', { status: 403 });
  const supabase = await createClient();
  const { data: org } = await supabase.from('organizations').select('id, name, created_at').eq('id', orgId).single();
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), format: 'solarops-export-1', organization: org };
  for (const t of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase.from(t).select(COLS[t] ?? '*').eq('org_id', orgId).range(from, from + PAGE - 1);
      if (error) return new NextResponse(`export failed (${t})`, { status: 500 });
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE || rows.length >= 200000) break;
    }
    out[t] = rows;
  }
  const [{ data: money }, { data: woMoney }] = await Promise.all([supabase.rpc('org_money', { p_org: orgId }), supabase.rpc('wo_money', { p_org: orgId })]);
  const m = (money ?? {}) as { tariff?: number | null; thresholds?: unknown };
  out.org_settings = (out.org_settings as Record<string, unknown>[]).map((r) => ({ ...r, tariff_mkd_mwh: m.tariff ?? null, priority_thresholds: m.thresholds ?? null }));
  const mkd = new Map((woMoney ?? []).map((w) => [w.id, w.est_loss_mkd]));
  out.work_orders = (out.work_orders as Record<string, unknown>[]).map((r) => ({ ...r, est_loss_mkd: mkd.get(r.id as string) ?? null }));
  const name = (org?.name ?? 'company').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40);
  return new NextResponse(JSON.stringify(out), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename*=UTF-8''solarops-${encodeURIComponent(name)}-${new Date().toISOString().slice(0, 10)}.json`, 'cache-control': 'no-store' } });
}
