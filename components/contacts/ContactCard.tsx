import { Mail, Phone, Siren } from 'lucide-react';
import type { ContactRow } from '@/lib/database.types';
import { telHref, type ContactsCopy } from '@/lib/copy/contacts';

// One contact with large call / email buttons (field use on a phone).
export function ContactCard({ c, x, plants, children }: { c: ContactsCopy; x: ContactRow; plants?: string; children?: React.ReactNode }) {
  return (
    <div className={`card flex h-full flex-col gap-3 ${x.emergency ? 'border-danger/40' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {x.emergency && <span className="badge bg-danger-soft text-danger"><Siren className="size-3" aria-hidden />{c.emergencyBadge}</span>}
            <span className="badge bg-surface-2 text-ink-2">{c.kinds[x.kind] ?? x.kind}</span>
          </div>
          <div className="mt-2 font-semibold">{x.name}</div>
          {x.organisation && <div className="text-sm text-ink-3">{x.organisation}</div>}
        </div>
      </div>
      {x.notes && <p className="text-sm text-ink-2">{x.notes}</p>}
      {plants && <p className="text-xs text-ink-3">{plants}</p>}
      <div className="mt-auto flex flex-wrap gap-2">
        {x.phone && <a href={telHref(x.phone)} className={`btn ${x.emergency ? 'btn-primary' : ''}`}><Phone className="size-4" aria-hidden /><span className="tabular">{x.phone}</span></a>}
        {x.phone2 && <a href={telHref(x.phone2)} className="btn"><Phone className="size-4" aria-hidden /><span className="tabular">{x.phone2}</span></a>}
        {x.email && <a href={`mailto:${x.email}`} className="btn"><Mail className="size-4" aria-hidden />{c.email}</a>}
        {children}
      </div>
    </div>
  );
}
