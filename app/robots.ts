import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://solar-ops-psi.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/app', '/join', '/auth'] }], sitemap: `${SITE}/sitemap.xml` };
}
