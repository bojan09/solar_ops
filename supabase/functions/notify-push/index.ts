// notify-push: sends a notification to the person's devices (Web Push) and removes dead subscriptions.
// Called by the database (pg_net, Vault token on `x-push-token`) when a notification row is inserted:
//   { action: 'send', id }  → push to every subscription of the notification's user;
//   { action: 'init' }      → make sure the VAPID key pair exists (created here on first use, kept in Vault).
// The token is checked by the database functions (push_job / push_set_vapid / push_result); this function holds no secret.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import webpush from 'npm:web-push@3.6.7';

// VAPID contact: the app's address (secret APP_URL, shared with notify-email).
const SUBJECT = (Deno.env.get('APP_URL') || 'https://solar-ops-psi.vercel.app').replace(/\/+$/, '');

function adminKey() {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) { try { const k = JSON.parse(keys)?.default; if (k) return k as string; } catch { /* fall back */ } }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function newVapid() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = b64url(await crypto.subtle.exportKey('raw', kp.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub, priv: jwk.d! };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const token = req.headers.get('x-push-token') ?? '';
  if (!token) return new Response('unauthorized', { status: 401 });
  const body = await req.json().catch(() => ({}));
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false } });

  const job = await sb.rpc('push_job', { p_token: token, p_id: body.id ?? '00000000-0000-0000-0000-000000000000' });
  if (job.error) return Response.json({ ok: false, error: job.error.code === '42501' ? 'forbidden' : 'job_failed' }, { status: job.error.code === '42501' ? 401 : 500 });
  let { vapid_public: pub, vapid_private: priv } = job.data as { vapid_public: string | null; vapid_private: string | null };
  if (!pub || !priv) {
    const k = await newVapid();
    await sb.rpc('push_set_vapid', { p_token: token, p_public: k.pub, p_private: k.priv });
    const again = await sb.rpc('push_job', { p_token: token, p_id: body.id ?? '00000000-0000-0000-0000-000000000000' });
    pub = (again.data as { vapid_public: string }).vapid_public; priv = (again.data as { vapid_private: string }).vapid_private;
  }
  if (body.action === 'init') return Response.json({ ok: true, public: pub });

  const d = job.data as { title: string | null; body: string | null; link: string | null; tag: string; subs: { id: string; endpoint: string; p256dh: string; auth: string }[] };
  if (!d.title) return Response.json({ ok: true, sent: 0 });
  webpush.setVapidDetails(SUBJECT, pub!, priv!);
  const payload = JSON.stringify({ title: d.title, body: d.body ?? '', url: d.link ?? '/app', tag: d.tag });
  let sent = 0;
  await Promise.all(d.subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 12 * 3600, urgency: 'high' });
      sent++;
      await sb.rpc('push_result', { p_token: token, p_sub: s.id, p_ok: true, p_gone: false });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode ?? 0;
      await sb.rpc('push_result', { p_token: token, p_sub: s.id, p_ok: false, p_gone: code === 404 || code === 410 });
    }
  }));
  return Response.json({ ok: true, sent, subs: d.subs.length });
});
