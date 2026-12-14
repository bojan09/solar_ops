// Content Security Policy. Pages with user data (/app, auth, join, offline) are rendered per request and get a
// strict policy: scripts only with this request's nonce ('strict-dynamic' lets Next's own chunks load). Public
// marketing/legal pages stay statically rendered (fast first load, no user data) and allow inline scripts instead.
// Styles allow inline (React style attributes, Leaflet, Motion). No eval in production.
import { SUPABASE_URL } from '@/lib/supabase/env';

const STRICT = /^\/(app|sign-in|sign-up|join|auth|offline)(\/|$)/;

export function cspFor(pathname: string, nonce: string, dev: boolean) {
  const supa = new URL(SUPABASE_URL);
  const script = STRICT.test(pathname)
    ? `'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`
    : `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`;
  return [
    "default-src 'self'",
    `script-src ${script}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supa.origin} https://tile.openstreetmap.org https://*.tile.openstreetmap.org`,
    "font-src 'self'",
    `connect-src 'self' ${supa.origin} wss://${supa.host} https://nominatim.openstreetmap.org`,
    "media-src 'self' blob:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}
