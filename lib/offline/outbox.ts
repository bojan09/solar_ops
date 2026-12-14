// Outbox: actions taken in field mode are stored first, then sent in order when there is a connection.
// Work-order and fault actions go through apply_op (idempotent by operation id; conflicts when the order moved on).
// Photos go straight to Storage under a path derived from the operation id, so a retry never stores a file twice.
import { createClient } from '@/lib/supabase/client';
import { blobDelete, blobGet, blobPut, outboxAll, outboxDelete, outboxPut } from './idb';

export type OpKind = 'wo_transition' | 'wo_comment' | 'report_fault' | 'upload';
export type OpState = 'pending' | 'conflict' | 'failed';
export type Op = {
  id: string; orgId: string; kind: OpKind; payload: Record<string, unknown>; createdAt: number;
  state: OpState; result?: Record<string, unknown>; tries?: number;
};
export const CHANGED = 'solarops:outbox';
const notify = () => window.dispatchEvent(new Event(CHANGED));

export async function listOps(orgId?: string) {
  const all = await outboxAll<Op>();
  return all.filter((o) => !orgId || o.orgId === orgId).sort((a, b) => a.createdAt - b.createdAt);
}

export async function enqueue(orgId: string, kind: OpKind, payload: Record<string, unknown>, blob?: Blob) {
  const id = crypto.randomUUID();
  if (blob) await blobPut(id, blob);
  await outboxPut({ id, orgId, kind, payload: { ...payload, at: new Date().toISOString() }, createdAt: Date.now(), state: 'pending' } satisfies Op);
  notify();
  void flush();
  return id;
}

export async function discard(id: string) { await outboxDelete(id); await blobDelete(id); notify(); }

// Re-send a conflicted work-order change against the status the server now has.
export async function retryFrom(op: Op, currentStatus: string) {
  await outboxPut({ ...op, id: crypto.randomUUID(), payload: { ...op.payload, expect: currentStatus }, state: 'pending', result: undefined, createdAt: Date.now() } satisfies Op);
  await outboxDelete(op.id);
  notify(); void flush();
}

const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/webp': 'webp' };
let running: Promise<{ sent: number; blocked: boolean }> | null = null;

// Send pending operations in order. Stops at the first network failure (tries again later); a refusal or conflict is
// kept for the person to see and does not block the rest.
export function flush() {
  if (running) return running;
  // Clear the guard only after assignment: an early synchronous return must not leave it set forever.
  const p = (async () => {
    let sent = 0;
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return { sent, blocked: true };
      const sb = createClient();
      for (const op of await listOps()) {
        if (op.state !== 'pending') continue;
        try {
          if (op.kind === 'upload') {
            const blob = await blobGet(op.id);
            if (!blob) { await outboxDelete(op.id); continue; }
            const p = op.payload as { ownerKind: string; ownerId: string; mime: string };
            const path = `${op.orgId}/${p.ownerKind}/${p.ownerId}/${op.id}.${EXT[p.mime] ?? 'jpg'}`;
            const up = await sb.storage.from('attachments').upload(path, blob, { contentType: p.mime, upsert: false });
            if (up.error && !/exists|duplicate/i.test(up.error.message)) {
              if (/fetch|network|Failed/i.test(up.error.message)) return { sent, blocked: true };
              await outboxPut({ ...op, state: 'failed', result: { error: up.error.message.slice(0, 80) } }); continue;
            }
            const row = await sb.from('attachments').insert({ org_id: op.orgId, owner_kind: p.ownerKind, owner_id: p.ownerId, path, mime: p.mime, size_bytes: blob.size });
            if (row.error && row.error.code !== '23505') {
              if (!row.error.code) return { sent, blocked: true };
              await outboxPut({ ...op, state: 'failed', result: { error: row.error.code === '42501' ? 'forbidden' : row.error.message.slice(0, 80) } }); continue;
            }
            await outboxDelete(op.id); await blobDelete(op.id); sent++;
          } else {
            const { data, error } = await sb.rpc('apply_op', { p_op: op.id, p_kind: op.kind, p_payload: op.payload });
            if (error) {
              // No code = the request never reached the database (offline, timeout): try again later.
              if (!error.code || error.code.startsWith('40') || error.code.startsWith('08') || error.code === 'PGRST301') return { sent, blocked: true };
              await outboxPut({ ...op, state: 'failed', result: { error: error.code === '42501' ? 'forbidden' : error.message.slice(0, 80) } }); continue;
            }
            const res = (data ?? {}) as Record<string, unknown>;
            if (res.ok) { await outboxDelete(op.id); sent++; }
            else await outboxPut({ ...op, state: res.conflict ? 'conflict' : 'failed', result: res });
          }
        } catch {
          return { sent, blocked: true };
        } finally { notify(); }
      }
      return { sent, blocked: false };
    } catch {
      return { sent, blocked: true };
    }
  })();
  running = p;
  void p.finally(() => { if (running === p) running = null; });
  return p;
}
