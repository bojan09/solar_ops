import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { GoogleButton } from '@/components/GoogleButton';
import { SubmitButton } from '@/components/SubmitButton';
import { fill, type Dict } from '@/lib/i18n';
import { safeNext } from '@/lib/safeNext';
import { sendEmailLink, verifyCode } from '@/app/sign-in/actions';

type Mode = 'sign-in' | 'sign-up';
type SP = Record<string, string | undefined>;

// One form for both entry points: sign-in and sign-up run the same passwordless flow (Supabase creates the
// account on first sign-in); only the wording and the consent line differ.
export function AuthForm({ mode, t, sp }: { mode: Mode; t: Dict; sp: SP }) {
  const next = safeNext(sp.next);
  const email = sp.email ?? '';
  const err = sp.error === 'email' ? t.errEmail : sp.error === 'code' ? t.errCode : sp.error === 'rate' ? t.errRate : sp.error === 'send' ? t.errEmailSend : sp.error ? t.errGeneric : '';
  const self = `/${mode}`;
  const other = mode === 'sign-in' ? '/sign-up' : '/sign-in';
  const withNext = (path: string) => (next !== '/app' ? `${path}?next=${encodeURIComponent(next)}` : path);

  if (sp.sent) {
    return (
      <section aria-labelledby="auth-title">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><Mail className="size-6" aria-hidden /></span>
        <h1 id="auth-title" className="mt-5 text-3xl font-semibold tracking-tight">{t.checkEmailTitle}</h1>
        <p className="mt-2 text-ink-2" role="status">{fill(t.linkSent, { email })}</p>
        {err && <p className="error mt-4" role="alert">{err}</p>}
        <form action={verifyCode} className="mt-6 flex flex-col gap-3">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="from" value={mode} />
          <label className="label" htmlFor="code">{t.code}</label>
          <input className="input tabular text-center text-2xl font-semibold tracking-[0.5em]" id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,10}" maxLength={10} required autoFocus />
          <SubmitButton pending={t.verifying} className="btn btn-primary btn-lg w-full">{t.verify}</SubmitButton>
        </form>
        <Link className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand" href={withNext(self)}><ArrowLeft className="size-4" aria-hidden />{t.useOtherEmail}</Link>
      </section>
    );
  }

  return (
    <section aria-labelledby="auth-title">
      {mode === 'sign-up' && (
        <ol className="mb-6 flex items-center gap-2 text-xs font-medium text-ink-3" aria-label={t.signUpTitle}>
          {t.signUpSteps.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className={`grid size-6 place-items-center rounded-full ${i === 0 ? 'bg-brand text-on-brand' : 'border border-line-strong'}`} aria-current={i === 0 ? 'step' : undefined}>{i + 1}</span>
              <span className={i === 0 ? 'text-ink' : ''}>{s}</span>
              {i < t.signUpSteps.length - 1 && <span aria-hidden className="h-px w-6 bg-line-strong" />}
            </li>
          ))}
        </ol>
      )}
      <h1 id="auth-title" className="text-3xl font-semibold tracking-tight">{mode === 'sign-up' ? t.signUpTitle : t.signInTitle}</h1>
      <p className="mt-2 text-ink-2">{mode === 'sign-up' ? t.signUpLead : t.signInLead2}</p>
      {err && <p className="error mt-5" role="alert">{err}</p>}
      <div className="mt-7"><GoogleButton label={t.google} busyLabel={t.redirecting} next={next} /></div>
      <div className="my-6 flex items-center gap-3 text-xs text-ink-3"><span className="h-px flex-1 bg-line" />{t.or}<span className="h-px flex-1 bg-line" /></div>
      <form action={sendEmailLink} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="from" value={mode} />
        <div>
          <label className="label" htmlFor="email">{t.email}</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={email} required aria-describedby="email-hint" />
          <p id="email-hint" className="mt-1.5 text-xs text-ink-3">{t.emailHint}</p>
        </div>
        <SubmitButton pending={t.sending} className="btn btn-primary btn-lg w-full">{t.sendLink}</SubmitButton>
      </form>
      {mode === 'sign-up' && (
        <p className="mt-5 text-xs text-ink-3">
          {t.consentPre} <Link href="/terms" className="font-medium text-ink-2 underline underline-offset-2">{t.terms}</Link> {t.and} <Link href="/privacy" className="font-medium text-ink-2 underline underline-offset-2">{t.privacy}</Link>.
        </p>
      )}
      <p className="mt-8 border-t border-line pt-6 text-sm text-ink-2">
        {mode === 'sign-in' ? t.noAccount : t.haveAccount}{' '}
        <Link href={withNext(other)} className="font-semibold text-brand">{mode === 'sign-in' ? t.signUp : t.signIn}</Link>
      </p>
    </section>
  );
}
