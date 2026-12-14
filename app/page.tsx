import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLang } from '@/lib/i18n';
import { landingCopy } from '@/lib/copy/landing';
import { currentUser } from '@/lib/supabase/server';
import { SiteHeader } from '@/components/landing/SiteHeader';
import { Hero } from '@/components/landing/Hero';
import { Facts, Features, Roles, HowItWorks, Showcase, Faq, FinalCta, SiteFooter } from '@/components/landing/Sections';
import { Reveal } from '@/components/landing/Reveal';
import { Story } from '@/components/landing/Story';

export async function generateMetadata(): Promise<Metadata> {
  const c = landingCopy(await getLang());
  return { title: { absolute: c.meta.title }, description: c.meta.description, openGraph: { title: c.meta.title, description: c.meta.description } };
}

export default async function Home() {
  // Returning users go straight to their companies.
  if (await currentUser()) redirect('/app');
  const lang = await getLang();
  const c = landingCopy(lang);
  return (
    <>
      <SiteHeader c={c.nav} />
      <main id="main">
        <Hero c={c.hero} preview={c.preview} lang={lang} />
        <Facts c={c.facts} />
        <Features c={c.features} />
        <Roles c={c.roles} />
        <Story c={c.story} lang={lang} />
        <HowItWorks c={c.how} />
        <Showcase c={c.showcase} />
        <Faq c={c.faq} />
        <FinalCta c={c.cta} />
      </main>
      <SiteFooter c={c.footer} signIn={c.nav.signIn} />
      <Reveal />
    </>
  );
}
