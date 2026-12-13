import Link from 'next/link';
import { ChevronRight, MapPin, User } from 'lucide-react';
import type { OrderListRow } from '@/lib/data';
import { PRIORITY_TONE, WO_TONE, type OpsCopy } from '@/lib/copy/ops';
import { fill } from '@/lib/fill';

export function OrderList({ c, orgId, rows, people, today, dateFmt }: { c: OpsCopy; orgId: string; rows: OrderListRow[]; people: Map<string, string>; today: string; dateFmt: (d: string) => string }) {
  return (
    <ul className="card divide-y divide-line overflow-hidden p-0">
      {rows.map((w) => {
        const overdue = !!w.due_date && w.due_date < today && !['completed', 'closed', 'cancelled'].includes(w.status);
        return (
          <li key={w.id}>
            <Link href={`/app/${orgId}/work-orders/${w.id}`} className="flex min-h-16 items-center gap-3 px-5 py-3 hover:bg-surface-2">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="tabular text-xs font-semibold text-ink-3">{w.number}</span>
                  <span className={`badge ${PRIORITY_TONE[w.priority]}`}>{c.priorities[w.priority]}</span>
                  <span className={`badge ${WO_TONE[w.status]}`}>{c.statuses[w.status]}</span>
                  {overdue && <span className="badge bg-danger-soft text-danger">{c.overdue}</span>}
                </span>
                <span className="mt-1 block truncate font-medium">{w.title}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-3">
                  <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{w.plants?.code}{w.positions ? ` · ${w.positions.code}` : ''}</span>
                  <span className="inline-flex items-center gap-1"><User className="size-3" aria-hidden />{w.assignee_id ? people.get(w.assignee_id) ?? '—' : c.unassigned}</span>
                  {w.due_date && <span className={overdue ? 'font-semibold text-danger' : ''}>{fill(c.dueIn, { date: dateFmt(w.due_date) })}</span>}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
