// Sends a browser error to the built-in error log (signed-in users; the database rate-limits and trims).
// The Supabase client is loaded only when an error actually happens, so it is not part of every page's first load.

const seen = new Set<string>();
export function reportError(kind: 'error' | 'rejection' | 'boundary', err: unknown) {
  try {
    const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : JSON.stringify(err ?? null));
    const key = `${kind}:${e.message}`;
    if (seen.has(key)) return; // same error once per page load
    seen.add(key);
    void import('@/lib/supabase/client').then(({ createClient }) => createClient().rpc('log_client_error', {
      p_kind: kind, p_message: e.message.slice(0, 500), p_url: location.href.slice(0, 300), p_stack: (e.stack ?? '').slice(0, 4000),
      p_ua: navigator.userAgent.slice(0, 300), p_release: process.env.NEXT_PUBLIC_APP_VERSION ?? null,
    }));
  } catch { /* never let reporting break the page */ }
}
