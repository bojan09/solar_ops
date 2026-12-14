// The deployed build's version (same value the pages were built with). Polled by the update bar.
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ v: process.env.NEXT_PUBLIC_APP_VERSION ?? 'dev' }, { headers: { 'cache-control': 'no-store' } });
}
