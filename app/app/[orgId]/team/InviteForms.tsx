'use client';
import { useActionState } from 'react';
import { createInvite, type InviteResult } from '../../actions';
import { CopyButton } from '@/components/CopyButton';

type L = Record<string, string>;
const DAYS = [1, 3, 7, 14, 30];
const USES = [1, 5, 10, 25, 50];
export function InviteForms({ orgId, t, roles, errors }: { orgId: string; t: L; roles: Record<string, string>; errors: Record<string, string> }) {
  const [res, act, busy] = useActionState<InviteResult, FormData>(createInvite, null);
  return (
    <div className="flex flex-col gap-4">
      {res && !res.ok && <p className="error" role="alert">{errors[res.error] ?? t.errGeneric}</p>}
      {res?.ok && (
        <div className="card flex flex-col items-center gap-3 border-brand text-center sm:flex-row sm:text-left" data-testid="invite-result">
          {res.kind === 'link' && <div className="shrink-0 rounded-lg bg-white p-1" dangerouslySetInnerHTML={{ __html: res.qr }} aria-label="QR" />}
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-sm font-semibold">{t.linkOnce}</p>
            <code className="break-all rounded-lg bg-surface-2 px-2 py-1 text-xs" data-testid="invite-link">{res.link}</code>
            <div><CopyButton text={res.link} label={t.copy} done={t.copied} /></div>
            {res.kind === 'email' && <p className="text-xs text-ink-2">{t.emailNotSent}</p>}
          </div>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <form action={act} className="card flex flex-col gap-4">
          <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="kind" value="link" />
          <div><h3 className="font-semibold">{t.newLink}</h3><p className="mt-1 text-sm text-ink-2">{t.newLinkLead}</p></div>
          <div><label className="label" htmlFor="l-role">{t.role}</label>
            <select className="input" id="l-role" name="role" defaultValue="technician"><option value="technician">{roles.technician}</option><option value="viewer">{roles.viewer}</option></select></div>
          {/* Short one-line labels so the two fields line up; what they mean goes under them. */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="l-days">{t.days}</label>
              <select className="input" id="l-days" name="days" defaultValue="7" aria-describedby="l-days-h">
                {DAYS.map((d) => <option key={d} value={d}>{d === 1 ? t.oneDay : t.nDays.replace('{n}', String(d))}</option>)}
              </select>
              <p id="l-days-h" className="mt-1 text-xs text-ink-3">{t.daysHint}</p></div>
            <div><label className="label" htmlFor="l-max">{t.usesLabel}</label>
              <select className="input" id="l-max" name="maxUses" defaultValue="" aria-describedby="l-max-h">
                <option value="">{t.unlimited}</option>
                {USES.map((u) => <option key={u} value={u}>{u === 1 ? t.oneUse : t.nUses.replace('{n}', String(u))}</option>)}
              </select>
              <p id="l-max-h" className="mt-1 text-xs text-ink-3">{t.usesHint}</p></div>
          </div>
          <button className="btn btn-primary mt-auto" type="submit" disabled={busy}>{t.createLink}</button>
        </form>
        <form action={act} className="card flex flex-col gap-4">
          <input type="hidden" name="orgId" value={orgId} /><input type="hidden" name="kind" value="email" />
          <div><h3 className="font-semibold">{t.newEmail}</h3><p className="mt-1 text-sm text-ink-2">{t.newEmailLead}</p></div>
          <div><label className="label" htmlFor="e-email">{t.email}</label><input className="input" id="e-email" name="email" type="email" required autoComplete="off" /></div>
          <div><label className="label" htmlFor="e-role">{t.role}</label>
            <select className="input" id="e-role" name="role" defaultValue="technician"><option value="technician">{roles.technician}</option><option value="viewer">{roles.viewer}</option><option value="owner">{roles.owner}</option></select>
            <p className="mt-1 text-xs text-ink-3">{t.emailValid}</p></div>
          <input type="hidden" name="days" value="7" />
          <button className="btn mt-auto" type="submit" disabled={busy}>{t.createEmailInvite}</button>
        </form>
      </div>
    </div>
  );
}
