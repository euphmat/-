import type { AppData, Reservation } from '../domain/types';

/**
 * ブラウザ内保存（IndexedDB）。
 * 予約は件数が多いため月ごとのキー（reservations:YYYY-MM）に分割し、
 * 変更のあった月だけを書き込む。
 */

export type StorageMode = 'indexeddb' | 'memory';

const DB_NAME = 'meeting-room-reservation';
const DB_VERSION = 1;
const STORE = 'kv';
const RES_PREFIX = 'reservations:';

export type SimpleKey = Exclude<keyof AppData, 'reservations'>;

export const SIMPLE_KEYS: SimpleKey[] = [
  'meta',
  'settings',
  'sites',
  'rooms',
  'equipment',
  'departments',
  'users',
  'blocks',
  'notices',
  'notifications',
  'logs',
  'favorites',
  'noticeReads',
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      // 別タブでバージョンが上がった場合は閉じる
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
    req.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
  });
}

export async function probeStorage(): Promise<StorageMode> {
  try {
    await openDb();
    return 'indexeddb';
  } catch {
    return 'memory';
  }
}

/** 保存済みデータを読み込む（未保存なら null） */
export async function loadData(): Promise<AppData | null> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readonly');
  const store = tx.objectStore(STORE);
  const entries = new Map<string, unknown>();
  await new Promise<void>((resolve, reject) => {
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        resolve();
        return;
      }
      entries.set(String(cursor.key), cursor.value);
      cursor.continue();
    };
    req.onerror = () => reject(req.error);
  });
  if (!entries.has('meta')) return null;
  const reservations: Reservation[] = [];
  for (const [key, value] of entries) {
    if (key.startsWith(RES_PREFIX) && Array.isArray(value)) reservations.push(...(value as Reservation[]));
  }
  const data: Partial<AppData> = { reservations };
  for (const k of SIMPLE_KEYS) {
    if (entries.has(k)) (data as Record<string, unknown>)[k] = entries.get(k);
  }
  for (const k of SIMPLE_KEYS) {
    if (!(k in data)) return null; // 欠損があれば初期化し直す
  }
  return data as AppData;
}

export function groupByMonth(reservations: Reservation[]): Map<string, Reservation[]> {
  const map = new Map<string, Reservation[]>();
  for (const r of reservations) {
    const m = r.date.slice(0, 7);
    const list = map.get(m);
    if (list) list.push(r);
    else map.set(m, [r]);
  }
  return map;
}

export interface SavePatch {
  simple: Partial<Pick<AppData, SimpleKey>>;
  /** 書き込む月（空配列ならキーを削除） */
  months?: Map<string, Reservation[]>;
}

export async function saveData(patch: SavePatch): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  for (const [k, v] of Object.entries(patch.simple)) store.put(v, k);
  if (patch.months) {
    for (const [m, list] of patch.months) {
      if (list.length) store.put(list, RES_PREFIX + m);
      else store.delete(RES_PREFIX + m);
    }
  }
  await txDone(tx);
}

/** すべて置き換えて保存 */
export async function saveAll(data: AppData): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  store.clear();
  for (const k of SIMPLE_KEYS) store.put(data[k], k);
  for (const [m, list] of groupByMonth(data.reservations)) store.put(list, RES_PREFIX + m);
  await txDone(tx);
}

export async function clearData(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).clear();
  await txDone(tx);
}

/** ブラウザの保存容量の目安 */
export async function estimateUsage(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const e = await navigator.storage.estimate();
    return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
  } catch {
    return null;
  }
}
