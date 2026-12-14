// Web Push on this device: subscribe with the project's VAPID public key (read from the database) and save the
// subscription; unsubscribe removes it. All calls are no-ops where push is not supported (e.g. iOS outside an
// installed app, or a browser without service workers).
import { createClient } from '@/lib/supabase/client';

export type PushState = 'unsupported' | 'denied' | 'off' | 'on';

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const keyBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function registration() {
  return (await navigator.serviceWorker.getRegistration('/')) ?? navigator.serviceWorker.register('/sw.js', { scope: '/' });
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const sb = createClient();
  const { data: key, error } = await sb.rpc('vapid_public_key');
  if (error || !key) throw new Error('no_key');
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  const j = sub.toJSON();
  const { error: e2 } = await sb.rpc('save_push_subscription', { p_endpoint: sub.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth, p_ua: navigator.userAgent.slice(0, 200) });
  if (e2) throw e2;
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    try { await createClient().rpc('delete_push_subscription', { p_endpoint: sub.endpoint }); } catch { /* offline: the row goes when the push fails */ }
    await sub.unsubscribe();
  }
  return 'off';
}
