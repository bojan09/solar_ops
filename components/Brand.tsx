import Link from 'next/link';
import Image from 'next/image';

export function Brand({ href = '/', tone = 'light' }: { href?: string; tone?: 'light' | 'dark' }) {
  return (
    <Link href={href} className={`flex min-h-11 items-center gap-2 font-bold ${tone === 'dark' ? 'text-white' : 'text-ink'}`} aria-label="SolarOps">
      <Image src="/logo.svg" alt="" width={34} height={30} priority />
      <span className="text-lg tracking-tight">Solar<span className={tone === 'dark' ? 'text-sun' : 'text-brand'}>Ops</span></span>
    </Link>
  );
}
