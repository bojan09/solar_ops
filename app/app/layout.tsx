import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/supabase/server';

// Every /app page needs a signed-in user (the proxy also redirects; this is the server-side guarantee).
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/sign-in?next=/app');
  return <>{children}</>;
}
