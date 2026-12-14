import type { Metadata, Viewport } from 'next';
import { Onest } from 'next/font/google';
import './globals.css';
import { getLang } from '@/lib/i18n';
import { ServiceWorker } from '@/components/offline/ServiceWorker';

// Variable font with Cyrillic, so Macedonian renders in the brand font instead of a system fallback. Self-hosted by next/font.
const onest = Onest({ subsets: ['latin', 'cyrillic'], display: 'swap', variable: '--font-onest' });

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://solar-ops-psi.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'SolarOps — одржување на соларни централи', template: '%s · SolarOps' },
  description: 'Централи, опрема, дефекти, работни налози и производство на едно место – за сопственици и техничари на соларни централи.',
  icons: { icon: '/logo.svg', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'SolarOps', statusBarStyle: 'default' },
  openGraph: { type: 'website', siteName: 'SolarOps', locale: 'mk_MK', alternateLocale: ['en_US'] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#071226' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={onest.variable}>
      <body className="min-h-dvh font-sans antialiased">{children}<ServiceWorker /></body>
    </html>
  );
}
