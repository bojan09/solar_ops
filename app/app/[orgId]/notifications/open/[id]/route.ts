// Open a notification: mark it read, then go to what it is about (only links inside the app).
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest, { params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f-]{36}$/i.test(id)
    ? await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).select('link').maybeSingle()
    : { data: null };
  const to = data?.link && data.link.startsWith('/app/') ? data.link : `/app/${orgId}/notifications`;
  return NextResponse.redirect(new URL(to, request.nextUrl.origin), { status: 303 });
}
