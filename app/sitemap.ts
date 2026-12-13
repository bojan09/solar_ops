import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://solar-ops-psi.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/sign-up', '/sign-in'].map((p) => ({ url: `${SITE}${p}`, changeFrequency: 'monthly', priority: p ? 0.5 : 1 }));
}
