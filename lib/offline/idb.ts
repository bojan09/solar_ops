// Tiny IndexedDB wrapper (no dependencies) for offline field work. Stores:
//  kv     – snapshot of the technician's work and plants, current user id;
//  outbox – actions waiting to be sent (keyPath id = operation id sent to apply_op);
//  blobs  – photos taken offline, keyed by the outbox operation id.
const DB = 'solarops';
const VERSION = 1;
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((ok, fail) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbp = null; }; ok(req.result); };
    req.onerror = () => { dbp = null; fail(req.error); };
  });
  return dbp;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then((db) => new Promise((ok, fail) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => ok(req ? (req.result as T) : undefined);
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error);
  }));
}

export const kvGet = <T>(key: string) => run<T>('kv', 'readonly', (s) => s.get(key) as IDBRequest<T>);
export const kvSet = (key: string, value: unknown) => run('kv', 'readwrite', (s) => { s.put(value, key); });
export const outboxAll = <T>() => run<T[]>('outbox', 'readonly', (s) => s.getAll() as IDBRequest<T[]>).then((r) => r ?? []);
export const outboxPut = (op: unknown) => run('outbox', 'readwrite', (s) => { s.put(op); });
export const outboxDelete = (id: string) => run('outbox', 'readwrite', (s) => { s.delete(id); });
export const blobPut = (id: string, blob: Blob) => run('blobs', 'readwrite', (s) => { s.put(blob, id); });
export const blobGet = (id: string) => run<Blob>('blobs', 'readonly', (s) => s.get(id) as IDBRequest<Blob>);
export const blobDelete = (id: string) => run('blobs', 'readwrite', (s) => { s.delete(id); });

// Everything this browser keeps for offline work: database and service-worker caches.
export async function wipeAll() {
  try { (await dbp)?.close(); } catch { /* not open */ }
  dbp = null;
  await new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
  if ('caches' in window) for (const k of await caches.keys()) if (k.startsWith('solarops-')) await caches.delete(k);
}
