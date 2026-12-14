import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { LangToggle } from '@/components/LangToggle';
import { SignOutButton } from './SignOutButton';

// Simple bar for pages outside a company (company picker).
export function TopBar({ email, signOut }: { email: string; signOut: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
        <Brand href="/app" />
        <div className="flex items-center gap-2">
          <Link href="/app/account" className="hidden max-w-56 truncate text-sm text-ink-2 hover:text-brand sm:inline">{email}</Link>
          <LangToggle />
          <SignOutButton label={signOut} />
        </div>
      </div>
    </header>
  );
}
