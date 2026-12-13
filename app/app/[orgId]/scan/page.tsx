import type { Metadata } from 'next';
import { Search } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { Scanner } from '@/components/ops/Scanner';
import { SubmitButton } from '@/components/SubmitButton';
import { lookupCode } from './actions';

const T = {
  mk: { title: 'Скенирај QR', lead: 'Насочете ја камерата кон QR налепницата на уредот. Се отвора уредот со историјата, а од таму пријавувате дефект или додавате фотографија.', start: 'Вклучи камера', stop: 'Исклучи', starting: 'Се вклучува…', denied: 'Пристапот до камерата е одбиен. Дозволете го во поставките на прелистувачот.', noCamera: 'Овој уред нема достапна камера.', found: 'Прочитано', hint: 'Камерата се вклучува само кога ќе притиснете.', manual: 'Или внесете сериски број или код', code: 'Сериски број, инвентарна ознака или код на позиција', find: 'Најди', notFound: 'Ништо не е пронајдено за „{code}“.' },
  en: { title: 'Scan QR', lead: 'Point the camera at the unit’s QR label. The unit opens with its history; from there report a fault or add a photo.', start: 'Turn on camera', stop: 'Turn off', starting: 'Starting…', denied: 'Camera access was denied. Allow it in the browser settings.', noCamera: 'No camera is available on this device.', found: 'Read', hint: 'The camera turns on only when you press the button.', manual: 'Or type a serial number or code', code: 'Serial number, asset tag or position code', find: 'Find', notFound: 'Nothing found for “{code}”.' },
};

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getDict();
  return { title: T[lang].title };
}

export default async function Scan({ params, searchParams }: { params: Promise<{ orgId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { lang } = await getDict();
  const c = T[lang];
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-ink-2">{c.lead}</p></header>
      <Scanner c={c} orgId={orgId} />
      <form action={lookupCode} className="card space-y-3 p-5">
        <input type="hidden" name="orgId" value={orgId} />
        <label className="font-semibold" htmlFor="sc-code">{c.manual}</label>
        <div className="flex gap-2">
          <input id="sc-code" name="code" required autoComplete="off" className="input tabular" placeholder={c.code} defaultValue={sp.nf ?? ''} />
          <SubmitButton pending="…" className="btn btn-primary"><Search className="size-4" aria-hidden />{c.find}</SubmitButton>
        </div>
        {sp.nf && <p className="error" role="alert">{c.notFound.replace('{code}', sp.nf)}</p>}
      </form>
    </div>
  );
}
