// Only same-site paths are allowed as a post-sign-in destination (no open redirects).
// Decided by the URL parser, not by prefix checks: browsers drop tabs/newlines and treat "\" as "/", so
// "/\t/evil.com" or "/\\evil.com" would otherwise become "//evil.com". Anything that resolves to another origin, or
// contains control characters or backslashes, falls back.
const BASE = 'http://same-origin.invalid';

export function safeNext(v: unknown, fallback = '/app'): string {
  if (typeof v !== 'string' || !v.startsWith('/') || /[\u0000-\u001f\u007f\\]/.test(v)) return fallback;
  try {
    const u = new URL(v, BASE);
    if (u.origin !== BASE) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}
