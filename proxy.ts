import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';
import { cspFor } from '@/lib/csp';

// Every request: a fresh nonce and the Content-Security-Policy (Next.js reads the request header and puts the nonce
// on its scripts), then the Supabase session refresh.
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = cspFor(request.nextUrl.pathname, nonce, process.env.NODE_ENV === 'development');
  request.headers.set('x-nonce', nonce);
  request.headers.set('content-security-policy', csp);
  const response = await updateSession(request);
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }],
    },
  ],
};
