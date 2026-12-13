import { Languages } from 'lucide-react';
import { setLang } from '@/app/actions';
import { getDict } from '@/lib/i18n';

// Switches the per-device language cookie. Shows the language you switch TO, in that language.
export async function LangToggle({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { t, lang } = await getDict();
  return (
    <form action={setLang}>
      <input type="hidden" name="lang" value={lang === 'mk' ? 'en' : 'mk'} />
      <button className={`btn btn-sm ${tone === 'dark' ? 'btn-ghost-dark' : ''}`} type="submit" lang={lang === 'mk' ? 'en' : 'mk'}>
        <Languages className="size-3.5" aria-hidden />{t.language}
      </button>
    </form>
  );
}
