import { LogOut } from 'lucide-react';

export function SignOutButton({ label, className = 'btn btn-sm' }: { label: string; className?: string }) {
  return (
    <form action="/auth/sign-out" method="post">
      <button className={className} type="submit"><LogOut className="size-3.5" aria-hidden />{label}</button>
    </form>
  );
}
