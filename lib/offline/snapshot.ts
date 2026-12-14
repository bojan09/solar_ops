// Field-mode snapshot: the technician's open work orders and the company's plants, kept in IndexedDB so the field
// page opens without a connection. Refreshed whenever the page is online; tied to the signed-in user (another user on
// the same browser starts from an empty store).
import { createClient } from '@/lib/supabase/client';
import { kvGet, kvSet, wipeAll } from './idb';

export const OPEN_STATUSES = ['assigned', 'accepted', 'in_progress', 'paused'] as const;
export type SnapOrder = {
  id: string; number: string; title: string; description: string | null; status: string; priority: string; due_date: string | null; type: string;
  plant_id: string; plant: string; position: string | null; est_loss_mkd: number | null;
};
export type Snapshot = { at: number; userId: string; orders: SnapOrder[]; plants: { id: string; code: string; name: string }[] };

const key = (orgId: string) => `snap:${orgId}`;

// Clears everything when a different user signs in on this browser.
export async function bindUser(userId: string) {
  const prev = await kvGet<string>('user');
  if (prev && prev !== userId) await wipeAll();
  await kvSet('user', userId);
}

export const readSnapshot = (orgId: string) => kvGet<Snapshot>(key(orgId));

export async function refreshSnapshot(orgId: string, userId: string): Promise<Snapshot | null> {
  const sb = createClient();
  const [o, p] = await Promise.all([
    sb.from('work_orders').select('id, number, title, description, status, priority, due_date, type, plant_id, est_loss_mkd, plants(code, name), positions(code)')
      .eq('org_id', orgId).eq('assignee_id', userId).in('status', [...OPEN_STATUSES]).order('due_date', { ascending: true, nullsFirst: false }).limit(200),
    sb.from('plants').select('id, code, name').eq('org_id', orgId).order('code').limit(500),
  ]);
  if (o.error || p.error) return null;
  type Row = Omit<SnapOrder, 'plant' | 'position'> & { plants: { code: string; name: string } | null; positions: { code: string } | null };
  const snap: Snapshot = {
    at: Date.now(), userId,
    orders: ((o.data ?? []) as unknown as Row[]).map(({ plants, positions, ...r }) => ({ ...r, plant: plants ? `${plants.code} · ${plants.name}` : '', position: positions?.code ?? null })),
    plants: p.data ?? [],
  };
  await kvSet(key(orgId), snap);
  return snap;
}
