'use client';
// Field mode: the technician's open work orders and fault reporting, usable without internet. Data comes from the
// snapshot in IndexedDB (refreshed when online); every action is stored in the outbox first and sent when possible.
// The page shows each work order's status as it will be once the waiting changes are sent.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Camera, ChevronDown, CloudOff, Loader2, MapPin, RefreshCw, Send, TriangleAlert, Wifi } from 'lucide-react';
import { fill } from '@/lib/fill';
import { NEXT, type FieldCopy } from '@/lib/copy/field';
import { bindUser, readSnapshot, refreshSnapshot, type Snapshot } from '@/lib/offline/snapshot';
import { CHANGED, discard, enqueue, flush, listOps, retryFrom, type Op } from '@/lib/offline/outbox';
import { MAX_BYTES, shrink } from '@/lib/image';
import { MIN_COMPLETION_WORDS, wordCount } from '@/lib/words';

type Props = { c: FieldCopy; orgId: string; userId: string; today: string };
const subscribeOnline = (cb: () => void) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); }; };
const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
const PRI_TONE: Record<string, string> = { low: 'bg-surface-2 text-ink-2', medium: 'bg-brand-soft text-brand-ink', high: 'bg-warn-soft text-warn', critical: 'bg-danger-soft text-danger' };

export function FieldApp({ c, orgId, userId, today }: Props) {
  const [snap, setSnap] = useState<Snapshot | null | undefined>(undefined);
  const [ops, setOps] = useState<Op[]>([]);
  const online = useOnline();
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (text: string, tone: 'ok' | 'error' = 'ok') => { setMsg({ text, tone }); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(null), 4000); };
  // Fixed "14.12.2026 10:49" in plant time (Intl's mk-MK data is missing in some browsers).
  const dt = useMemo(() => {
    const f = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Skopje' });
    return { format: (v: number) => { const p = Object.fromEntries(f.formatToParts(v).map((x) => [x.type, x.value])); return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`; } };
  }, []);
  const day = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

  const reloadOps = useCallback(async () => setOps(await listOps(orgId)), [orgId]);
  const sync = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const r = await flush();
      if (!r.blocked || r.sent) { const s = await refreshSnapshot(orgId, userId); if (s) setSnap(s); }
    } finally { setSyncing(false); void reloadOps(); }
  }, [orgId, userId, reloadOps]);

  useEffect(() => {
    let alive = true;
    try { localStorage.setItem('solarops.lastField', `/app/${orgId}/field`); } catch { /* storage unavailable */ }
    (async () => {
      await bindUser(userId);
      const s = await readSnapshot(orgId);
      if (alive) setSnap(s ?? null);
      await reloadOps();
      if (navigator.onLine) await sync();
    })();
    const up = () => void sync();
    const changed = () => void reloadOps();
    window.addEventListener('online', up); window.addEventListener(CHANGED, changed);
    const every = setInterval(() => { if (navigator.onLine) void sync(); }, 60000);
    return () => { alive = false; window.removeEventListener('online', up); window.removeEventListener(CHANGED, changed); clearInterval(every); };
  }, [orgId, userId, reloadOps, sync]);

  // Status after the waiting changes.
  const statusOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of snap?.orders ?? []) m.set(o.id, o.status);
    for (const op of ops) if (op.kind === 'wo_transition' && op.state === 'pending') m.set(String(op.payload.wo), String(op.payload.to));
    return m;
  }, [snap, ops]);
  const pending = ops.filter((o) => o.state === 'pending').length;
  const problems = ops.filter((o) => o.state !== 'pending');
  const orderLabel = (id: unknown) => snap?.orders.find((o) => o.id === id)?.number ?? '';
  const plantLabel = (id: unknown) => snap?.plants.find((p) => p.id === id)?.code ?? '';
  const queued = () => say(navigator.onLine ? c.sent : c.queued);

  async function transition(id: string, to: string, note?: string) {
    if (to === 'completed' && wordCount(note) < MIN_COMPLETION_WORDS) { say(c.errors.note, 'error'); return false; }
    await enqueue(orgId, 'wo_transition', { wo: id, to, expect: statusOf.get(id), note: note?.trim() || null });
    queued(); return true;
  }
  async function comment(id: string, note: string) { if (!note.trim()) return false; await enqueue(orgId, 'wo_comment', { wo: id, note: note.trim().slice(0, 4000) }); queued(); return true; }
  async function photo(id: string, file: File | undefined) {
    if (!file) return;
    const blob = await shrink(file);
    if (blob.size > MAX_BYTES) { say(c.errors.forbidden, 'error'); return; }
    await enqueue(orgId, 'upload', { ownerKind: 'work_order', ownerId: id, mime: blob.type || file.type }, blob);
    say(c.photoQueued);
  }
  async function report(fd: FormData) {
    const title = String(fd.get('title') ?? '').trim(); const plant = String(fd.get('plant') ?? '');
    if (!plant) { say(c.errors.plant, 'error'); return false; }
    if (title.length < 3 || title.length > 160) { say(c.errors.title, 'error'); return false; }
    await enqueue(orgId, 'report_fault', { plant, position: String(fd.get('position') ?? '').trim() || null, title, description: String(fd.get('description') ?? '').trim().slice(0, 4000) || null, severity: String(fd.get('severity') ?? 'major') });
    queued(); return true;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card flex flex-wrap items-center gap-3 p-4" role="status" aria-live="polite">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${online ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}`}>
          {online ? <Wifi className="size-4" aria-hidden /> : <CloudOff className="size-4" aria-hidden />}{online ? c.online : c.offline}
        </span>
        {syncing && <span className="inline-flex items-center gap-1.5 text-sm text-ink-2"><Loader2 className="size-4 animate-spin" aria-hidden />{c.syncing}</span>}
        {pending > 0 && <span className="tabular text-sm text-ink-2" data-testid="pending">{fill(c.pending, { n: String(pending) })}</span>}
        {problems.length > 0 && <span className="tabular text-sm font-medium text-danger">{fill(c.conflicts, { n: String(problems.length) })}</span>}
        <span className="flex-1" />
        {snap && <span className="text-xs text-ink-3">{fill(c.snapshotAt, { time: dt.format(snap.at) })}</span>}
        <button type="button" className="btn btn-sm" onClick={() => void sync()} disabled={!online || syncing}><RefreshCw className="size-3.5" aria-hidden />{c.syncNow}</button>
      </div>
      {msg && <p className={msg.tone === 'ok' ? 'ok' : 'error'} role={msg.tone === 'ok' ? 'status' : 'alert'}>{msg.text}</p>}

      {problems.length > 0 && (
        <section aria-labelledby="fx-problems" className="flex flex-col gap-2">
          <h2 id="fx-problems" className="text-sm font-semibold uppercase tracking-wide text-danger">{fill(c.conflicts, { n: String(problems.length) })}</h2>
          <ul className="card divide-y divide-line overflow-hidden p-0">
            {problems.map((op) => {
              const r = op.result ?? {}; const current = String(r.status ?? '');
              const canRetry = op.kind === 'wo_transition' && r.reason === 'status' && (NEXT[current] ?? []).includes(String(op.payload.to));
              return (
                <li key={op.id} className="flex flex-col gap-2 px-4 py-3">
                  <p className="text-sm"><span className="font-medium">{c.kinds[op.kind]} · {orderLabel(op.payload.wo) || plantLabel(op.payload.plant)}</span>{op.kind === 'wo_transition' && <> → {c.statuses[String(op.payload.to)]}</>}</p>
                  <p className="text-sm text-ink-2">{op.state === 'conflict' ? fill(c.conflict[String(r.reason)] ?? c.conflict.status, { status: c.statuses[current] ?? current }) : fill(c.failed, { error: c.errors[String(r.error)] ?? String(r.error ?? '') })}</p>
                  <div className="flex gap-2">
                    {canRetry && <button type="button" className="btn btn-sm btn-primary" onClick={() => void retryFrom(op, current)}>{c.applyAgain}</button>}
                    <button type="button" className="btn btn-sm" onClick={() => void discard(op.id)}>{c.discard}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="fx-orders" className="flex flex-col gap-2">
        <h2 id="fx-orders" className="text-xl font-semibold">{c.myOrders}</h2>
        {snap === undefined ? <p className="text-ink-3"><Loader2 className="inline size-4 animate-spin" aria-hidden /></p>
          : snap === null ? <p className="card text-ink-2">{c.noSnapshot}</p>
          : !snap.orders.length ? <p className="card text-ink-2">{c.noOrders}</p>
          : (
            <ul className="flex flex-col gap-2" id="field-orders">
              {snap.orders.map((o) => {
                const st = statusOf.get(o.id) ?? o.status; const isOpen = open === o.id; const late = o.due_date && o.due_date < today;
                return (
                  <li key={o.id} className="card overflow-hidden p-0" data-order={o.number}>
                    <button type="button" className="flex w-full items-start gap-3 px-4 py-3 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : o.id)}>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="tabular text-xs font-semibold text-ink-3">{o.number}</span>
                          <span className={`badge ${PRI_TONE[o.priority] ?? ''}`}>{c.priorities[o.priority]}</span>
                          <span className="badge bg-surface-2 text-ink-2" data-testid="status">{c.statuses[st] ?? st}</span>
                          {o.due_date && <span className={`text-xs ${late ? 'font-medium text-danger' : 'text-ink-3'}`}>{late ? c.overdue : fill(c.due, { date: day(o.due_date) })}</span>}
                        </span>
                        <span className="mt-1 block font-medium">{o.title}</span>
                        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-ink-3"><MapPin className="size-3" aria-hidden />{o.plant}{o.position ? ` · ${o.position}` : ''}</span>
                      </span>
                      <ChevronDown className={`mt-1 size-4 shrink-0 text-ink-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {isOpen && <OrderActions c={c} id={o.id} status={st} description={o.description} onTransition={transition} onComment={comment} onPhoto={photo} />}
                  </li>
                );
              })}
            </ul>
          )}
      </section>

      {snap && snap.plants.length > 0 && (
        <details className="card p-0">
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-5 font-semibold text-danger [&::-webkit-details-marker]:hidden"><TriangleAlert className="mr-2 size-4" aria-hidden />{c.report}</summary>
          <form className="grid gap-3 border-t border-line p-5 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await report(new FormData(f))) f.reset(); }}>
            <div><label className="label" htmlFor="fx-plant">{c.plant}</label><select id="fx-plant" name="plant" className="input" required defaultValue={snap.plants.length === 1 ? snap.plants[0].id : ''}><option value="" disabled>—</option>{snap.plants.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></div>
            <div><label className="label" htmlFor="fx-pos">{c.position}</label><input id="fx-pos" name="position" className="input uppercase" autoCapitalize="characters" /></div>
            <div><label className="label" htmlFor="fx-title">{c.faultTitle}</label><input id="fx-title" name="title" required minLength={3} maxLength={160} className="input" /></div>
            <div><label className="label" htmlFor="fx-sev">{c.severity}</label><select id="fx-sev" name="severity" className="input" defaultValue="major">{['minor', 'major', 'critical'].map((s) => <option key={s} value={s}>{c.severities[s]}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="fx-desc">{c.description}</label><textarea id="fx-desc" name="description" rows={2} maxLength={4000} className="input" /></div>
            <div className="flex justify-end sm:col-span-2"><button className="btn btn-primary" type="submit"><Send className="size-4" aria-hidden />{c.report}</button></div>
          </form>
        </details>
      )}

      <section aria-labelledby="fx-outbox" className="flex flex-col gap-2">
        <h2 id="fx-outbox" className="text-sm font-semibold uppercase tracking-wide text-ink-3">{c.outbox}</h2>
        {pending ? (
          <ul className="card divide-y divide-line overflow-hidden p-0 text-sm" id="field-outbox">
            {ops.filter((o) => o.state === 'pending').map((op) => (
              <li key={op.id} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">{c.kinds[op.kind]} · {orderLabel(op.payload.wo ?? op.payload.ownerId) || plantLabel(op.payload.plant)}{op.kind === 'wo_transition' && <> → {c.statuses[String(op.payload.to)]}</>}</span>
                <span className="tabular text-xs text-ink-3">{dt.format(op.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-3">{c.outboxEmpty}</p>}
      </section>
    </div>
  );
}

function OrderActions({ c, id, status, description, onTransition, onComment, onPhoto }: {
  c: FieldCopy; id: string; status: string; description: string | null;
  onTransition: (id: string, to: string, note?: string) => Promise<boolean>; onComment: (id: string, note: string) => Promise<boolean>; onPhoto: (id: string, f: File | undefined) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [text, setText] = useState('');
  const next = NEXT[status] ?? [];
  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-3">
      {description && <p className="whitespace-pre-line text-sm text-ink-2">{description}</p>}
      {next.includes('completed') && (
        <div>
          <label className="label" htmlFor={`fx-note-${id}`}>{c.completeNote}</label>
          <textarea id={`fx-note-${id}`} rows={3} className="input" value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={`fx-wc-${id}`} />
          <p id={`fx-wc-${id}`} className={`tabular mt-1 text-xs ${wordCount(note) >= MIN_COMPLETION_WORDS ? 'text-ok' : 'text-ink-3'}`} aria-live="polite">{fill(c.wordsCount, { n: String(wordCount(note)), min: String(MIN_COMPLETION_WORDS) })}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {next.map((to) => (
          <button key={to} type="button" className={`btn btn-sm ${to === 'completed' || to === 'in_progress' ? 'btn-primary' : ''}`} onClick={async () => { if (await onTransition(id, to, to === 'completed' ? note : undefined)) setNote(''); }}>{c.actions[to]}</button>
        ))}
        <input type="file" accept="image/*" capture="environment" className="sr-only" id={`fx-photo-${id}`} onChange={(e) => { void onPhoto(id, e.target.files?.[0]); e.target.value = ''; }} />
        <label htmlFor={`fx-photo-${id}`} className="btn btn-sm"><Camera className="size-3.5" aria-hidden />{c.photo}</label>
      </div>
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await onComment(id, text)) setText(''); }}>
        <label className="sr-only" htmlFor={`fx-cm-${id}`}>{c.comment}</label>
        <input id={`fx-cm-${id}`} className="input min-h-9 flex-1 py-1" placeholder={c.commentPh} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
        <button className="btn btn-sm" type="submit">{c.send}</button>
      </form>
    </div>
  );
}
