// storage-gc: removes files queued by the database (deleted attachments, deleted companies and records, uploads that
// never got a row) through the Storage API. Called hourly by pg_cron with the Vault token on `x-gc-token`; the token
// is checked by the database (storage_gc_claim / storage_gc_done), so this function holds no secret of its own.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const BATCH = 500;
const MAX_BATCHES = 20;

function adminKey() {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) { try { const k = JSON.parse(keys)?.default; if (k) return k as string; } catch { /* fall back */ } }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const token = req.headers.get('x-gc-token') ?? '';
  if (!token) return new Response('unauthorized', { status: 401 });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false } });
  let removed = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const { data: paths, error } = await sb.rpc('storage_gc_claim', { p_token: token, p_limit: BATCH });
    if (error) return Response.json({ ok: false, error: error.code === '42501' ? 'forbidden' : 'claim_failed' }, { status: error.code === '42501' ? 401 : 500 });
    if (!paths?.length) break;
    const { error: rmErr } = await sb.storage.from('attachments').remove(paths);
    await sb.rpc('storage_gc_done', { p_token: token, p_paths: paths, p_error: rmErr ? rmErr.message : null });
    if (rmErr) return Response.json({ ok: false, removed, error: 'remove_failed' }, { status: 502 });
    removed += paths.length;
    if (paths.length < BATCH) break;
  }
  return Response.json({ ok: true, removed });
});
