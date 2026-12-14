// Company data export (Owner): everything the company has, as one JSON file (photos are listed, not included).
// Reads go through the Owner's own session, so RLS applies; large tables are read in pages.
import { NextResponse } from 'next/server';
import { createClient, currentUser } from '@/lib/supabase/server';
import { membershipIn } from '@/lib/data';

const TABLES = ['plants', 'positions', 'equipment_types', 'equipment_models', 'equipment', 'installations', 'contacts', 'faults', 'work_orders', 'wo_events',
  'attachments', 'alarms', 'production_daily', 'deadlines', 'org_settings'] as const;
const PAGE = 1000;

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
      const { data, error } = await supabase.from(t).select('*').eq('org_id', orgId).range(from, from + PAGE - 1);
      if (error) return new NextResponse(`export failed (${t})`, { status: 500 });
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE || rows.length >= 200000) break;
    }
    out[t] = rows;
  }
  const name = (org?.name ?? 'company').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40);
  return new NextResponse(JSON.stringify(out), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename*=UTF-8''solarops-${encodeURIComponent(name)}-${new Date().toISOString().slice(0, 10)}.json`, 'cache-control': 'no-store' } });
}
