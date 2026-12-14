// notify-email: sends what the database queued in private.email_outbox (notifications, invitations) through the
// project's SMTP sender. Called by pg_cron every 5 minutes, only when something is waiting, with the Vault token on
// `x-email-token`; the token is checked by the database (email_claim / email_done).
// Secrets (Supabase Dashboard → Edge Functions → Secrets). Until SMTP_HOST, SMTP_USER and SMTP_PASS exist, nothing
// is claimed and messages expire after a day:
//   SMTP_HOST  e.g. smtp.gmail.com        SMTP_PORT  465 (25 and 587 are blocked for Edge Functions)
//   SMTP_USER  the sending account        SMTP_PASS  its app password
//   SMTP_FROM  optional, e.g. "SolarOps <solarops.notify@gmail.com>" (Gmail requires the account's own address)
//   APP_URL    optional, default https://solar-ops-psi.vercel.app (links in messages)
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import nodemailer from 'npm:nodemailer@10.6.1';

type Msg = { id: number; to_email: string; lang: 'mk' | 'en'; kind: string; subject: string; body: string; link: string | null };

const BATCH = 20;
const APP_URL = (Deno.env.get('APP_URL') || 'https://solar-ops-psi.vercel.app').replace(/\/+$/, '');

function adminKey() {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) { try { const k = JSON.parse(keys)?.default; if (k) return k as string; } catch { /* fall back */ } }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const T = {
  mk: { open: 'Отвори во SolarOps', join: 'Прифати ја поканата', why: 'Ја добивате оваа порака затоа што сте член на компанија во SolarOps.', off: 'Исклучете ги известувањата по е-пошта', invite: 'Ако не очекувавте покана, игнорирајте ја пораката.' },
  en: { open: 'Open in SolarOps', join: 'Accept the invitation', why: 'You receive this because you are a member of a company on SolarOps.', off: 'Turn off e-mail notifications', invite: 'If you did not expect an invitation, ignore this message.' },
};

function render(m: Msg) {
  const t = T[m.lang] ?? T.mk;
  const url = m.link ? APP_URL + m.link : APP_URL + '/app';
  const invite = m.kind === 'invitation';
  const button = invite ? t.join : t.open;
  const foot = invite ? t.invite : `${t.why} ${t.off}: ${APP_URL}/app/account`;
  const text = [m.subject, '', m.body, '', `${button}: ${url}`, '', '—', foot].join('\n');
  const footHtml = invite ? esc(t.invite) : `${esc(t.why)} <a href="${esc(APP_URL)}/app/account" style="color:#0369a1">${esc(t.off)}</a>.`;
  const html = `<!doctype html><html lang="${m.lang}"><body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0">
<tr><td style="padding:24px 24px 8px;font-size:14px;font-weight:bold;color:#0369a1">SolarOps</td></tr>
<tr><td style="padding:0 24px;font-size:20px;font-weight:bold;line-height:1.3">${esc(m.subject)}</td></tr>
<tr><td style="padding:12px 24px 0;font-size:15px;line-height:1.5;color:#334155">${esc(m.body)}</td></tr>
<tr><td style="padding:20px 24px 24px"><a href="${esc(url)}" style="display:inline-block;background:#0369a1;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 18px;border-radius:8px">${esc(button)}</a></td></tr>
</table>
<p style="max-width:560px;font-size:12px;line-height:1.5;color:#64748b;padding:12px 8px 0;margin:0">${footHtml}</p>
</td></tr></table></body></html>`;
  return { text, html };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const token = req.headers.get('x-email-token') ?? '';
  if (!token) return new Response('unauthorized', { status: 401 });

  const host = Deno.env.get('SMTP_HOST'); const user = Deno.env.get('SMTP_USER'); const pass = Deno.env.get('SMTP_PASS');
  // Not configured yet: leave the queue alone (messages expire after a day).
  if (!host || !user || !pass) return Response.json({ ok: true, configured: false, sent: 0 });
  const port = Number(Deno.env.get('SMTP_PORT') || 465);
  if (port === 25 || port === 587) return Response.json({ ok: false, error: 'port_blocked_use_465' }, { status: 500 });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('email_claim', { p_token: token, p_limit: BATCH });
  if (error) return Response.json({ ok: false, error: error.code === '42501' ? 'forbidden' : 'claim_failed' }, { status: error.code === '42501' ? 401 : 500 });
  const msgs = (data ?? []) as Msg[];
  if (!msgs.length) return Response.json({ ok: true, configured: true, sent: 0 });

  const from = Deno.env.get('SMTP_FROM') || `SolarOps <${user}>`;
  const tx = nodemailer.createTransport({ pool: true, maxConnections: 1, host, port, secure: port === 465, auth: { user, pass } });
  let sent = 0; let failed = 0;
  try {
    for (const m of msgs) {
      const { text, html } = render(m);
      // Company and plant names may contain line breaks: keep the subject on one line (no header injection).
      const subject = m.subject.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200);
      try {
        await tx.sendMail({ from, to: m.to_email, subject, text, html });
        await sb.rpc('email_done', { p_token: token, p_id: m.id, p_error: null });
        sent++;
      } catch (e) {
        failed++;
        // Record the reason without the recipient's address.
        const reason = e instanceof Error ? `${(e as { code?: string }).code ?? 'error'}: ${e.message}`.replaceAll(m.to_email, '<to>') : 'error';
        await sb.rpc('email_done', { p_token: token, p_id: m.id, p_error: reason });
      }
    }
  } finally {
    tx.close();
  }
  return Response.json({ ok: failed === 0, configured: true, sent, failed });
});
