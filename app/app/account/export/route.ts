// Personal data export (GDPR): the person's profile, memberships and notifications, as JSON. Own rows only (RLS).
import { NextResponse } from 'next/server';
import { createClient, currentUser } from '@/lib/supabase/server';

export async function GET() {
  const user = await currentUser();
  if (!user) return new NextResponse('unauthorized', { status: 401 });
  const supabase = await createClient();
  const [profile, memberships, notifications, devices] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('memberships').select('org_id, role, status, joined_via, created_at, organizations(name)').eq('user_id', user.id),
    supabase.from('notifications').select('kind, title, body, link, created_at, read_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5000),
    supabase.from('push_subscriptions').select('user_agent, created_at, last_ok_at').eq('user_id', user.id),
  ]);
  const body = JSON.stringify({ exported_at: new Date().toISOString(), email: user.email, profile: profile.data, memberships: memberships.data, notifications: notifications.data, push_devices: devices.data }, null, 2);
  return new NextResponse(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="solarops-my-data-${new Date().toISOString().slice(0, 10)}.json"`, 'cache-control': 'no-store' } });
}
