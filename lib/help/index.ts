// Help ("Како функционира"): role-based articles that describe the app as it is deployed. The text lives in
// content-mk.ts / content-en.ts (same keys, checked by TypeScript); this file holds what is not language-specific:
// who sees an article, which screens it explains (for the "?" button), and related articles.
import type { Role } from '@/lib/database.types';
import { SLUGS, META, canRead, type Slug } from './meta';
import type { Lang } from '@/lib/i18n';
export * from './meta';
import { mk } from './content-mk';
import { en } from './content-en';

export type Doc = { title: string; summary: string; body: string };

const TEXT: Record<Lang, Record<Slug, Doc>> = { mk, en };

export const docOf = (slug: Slug, lang: Lang): Doc => TEXT[lang][slug];
export const isSlug = (s: string): s is Slug => (SLUGS as readonly string[]).includes(s);

export function articlesFor(role: Role, lang: Lang) {
  return SLUGS.filter((s) => canRead(s, role)).map((slug) => ({ slug, kind: META[slug].kind, ...docOf(slug, lang) }));
}

// Plain search over title, summary and text (accents and case ignored); best matches first.
export function searchHelp(q: string, role: Role, lang: Lang) {
  const norm = (s: string) => s.toLocaleLowerCase(lang === 'mk' ? 'mk' : 'en').normalize('NFD').replace(/\p{M}/gu, '');
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return articlesFor(role, lang)
    .map((a) => {
      const t = norm(a.title), s = norm(a.summary), b = norm(a.body);
      let score = 0;
      for (const w of words) { if (t.includes(w)) score += 5; if (s.includes(w)) score += 3; if (b.includes(w)) score += 1; else if (!t.includes(w) && !s.includes(w)) return null; }
      return { ...a, score };
    })
    .filter((a): a is NonNullable<typeof a> => a !== null)
    .sort((x, y) => y.score - x.score);
}
