import { create } from 'zustand';
import { DayIndex } from '../domain/availability';
import { newId } from '../domain/id';
import { formatDate, formatRange, nowMinutes, toDateStr } from '../domain/time';
import type {
  AppData,
  AppNotification,
  Block,
  Department,
  Equipment,
  LogAction,
  Notice,
  NotificationKind,
  Reservation,
  Room,
  Settings,
  User,
} from '../domain/types';
import { DEFAULT_SETTINGS, DEFAULT_USER_ID, USERS } from '../data/masters';
import { groupByMonth, loadData, probeStorage, saveAll, saveData, SIMPLE_KEYS, type SimpleKey, type StorageMode } from '../data/persistence';
import { generateDemoData, SCHEMA_VERSION } from '../data/seed';

export interface AppState extends AppData {
  status: 'loading' | 'ready' | 'error';
  storageMode: StorageMode;
  currentUserId: string;
  /** 予約・利用停止の日付別索引（予約や利用停止が変わるたびに再構築） */
  index: DayIndex;
  /** 保存処理の状態 */
  saving: boolean;
  lastError?: string;
}

const emptyData = (): AppData => ({
  sites: [],
  rooms: [],
  equipment: [],
  departments: [],
  users: [],
  reservations: [],
  blocks: [],
  notices: [],
  notifications: [],
  logs: [],
  settings: { ...DEFAULT_SETTINGS },
  favorites: {},
  noticeReads: {},
  meta: { schemaVersion: SCHEMA_VERSION, seededOn: '' },
});

export const useAppStore = create<AppState>()(() => ({
  ...emptyData(),
  status: 'loading',
  storageMode: 'memory',
  currentUserId: DEFAULT_USER_ID,
  index: new DayIndex([]),
  saving: false,
}));

const get = useAppStore.getState;
const set = useAppStore.setState;

/* ------------------------------------------------------------------ */
/* 永続化                                                              */
/* ------------------------------------------------------------------ */

const USER_KEY = 'mrs.currentUserId';
const CHANNEL = 'mrs-sync';

const dirtyKeys = new Set<SimpleKey>();
const dirtyMonths = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let channel: BroadcastChannel | null = null;

function schedulePersist(keys: SimpleKey[], months: Iterable<string> = []) {
  for (const k of keys) dirtyKeys.add(k);
  for (const m of months) dirtyMonths.add(m);
  if (get().storageMode !== 'indexeddb') return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => void flush(), 200);
}

export async function flush(): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (get().storageMode !== 'indexeddb') return;
  if (dirtyKeys.size === 0 && dirtyMonths.size === 0) return;
  const state = get();
  const simple: Partial<Pick<AppData, SimpleKey>> = {};
  for (const k of dirtyKeys) (simple as Record<string, unknown>)[k] = state[k];
  let months: Map<string, Reservation[]> | undefined;
  if (dirtyMonths.size) {
    const grouped = groupByMonth(state.reservations);
    months = new Map([...dirtyMonths].map((m) => [m, grouped.get(m) ?? []]));
  }
  const keys = [...dirtyKeys];
  dirtyKeys.clear();
  dirtyMonths.clear();
  set({ saving: true });
  try {
    await saveData({ simple, months });
    channel?.postMessage({ type: 'changed', keys });
    set({ saving: false, lastError: undefined });
  } catch (e) {
    set({ saving: false, lastError: e instanceof Error ? e.message : String(e) });
  }
}

function withIndex(data: Partial<AppData>): Partial<AppState> {
  const s = get();
  const reservations = data.reservations ?? s.reservations;
  const blocks = data.blocks ?? s.blocks;
  return { ...data, index: new DayIndex(reservations, blocks) };
}

function normalize(data: AppData): AppData {
  return {
    ...data,
    reservations: [...data.reservations].sort((a, b) => (a.date === b.date ? a.start - b.start : a.date.localeCompare(b.date))),
  };
}

/** 以前の初期ユーザー（u01）の名前。この名前のまま保存されているデータは現在の名前に置き換える */
const LEGACY_DEFAULT_USER = { name: '森田 啓介', kana: 'モリタ ケイスケ', email: 'keisuke.morita@example.com' };

/** 以前の既定のシステム名（この名前のまま保存されているデータは現在の既定名に置き換える） */
const LEGACY_SYSTEM_NAME = '会議室予約システム';

/**
 * 以前のバージョンで保存されたデータのシステム名を現在の既定名にそろえる。
 * 管理者が変更したシステム名や、編集されたお知らせはそのまま残す。
 */
export function migrateLegacyNames(data: AppData): { data: AppData; keys: SimpleKey[] } {
  const keys: SimpleKey[] = [];
  let next = data;
  const current = DEFAULT_SETTINGS.systemName;
  if (data.settings.systemName === LEGACY_SYSTEM_NAME) {
    next = { ...next, settings: { ...next.settings, systemName: current } };
    keys.push('settings');
  }
  // 組織名の既定値がなかった頃のデータ: 空欄のままなら既定の組織名を入れる（1 回だけ。後で管理者が空欄にした場合は残す）
  if (!data.meta?.orgNameApplied) {
    if (!data.settings.orgName) {
      next = { ...next, settings: { ...next.settings, orgName: DEFAULT_SETTINGS.orgName } };
      if (!keys.includes('settings')) keys.push('settings');
    }
    next = { ...next, meta: { ...next.meta, orgNameApplied: true } };
    keys.push('meta');
  }
  // 初期ユーザーの名前の変更（管理者が名前を変えていた場合はそのまま残す）
  const legacyUser = data.users.find((u) => u.id === DEFAULT_USER_ID && u.name === LEGACY_DEFAULT_USER.name);
  const currentUser = USERS.find((u) => u.id === DEFAULT_USER_ID);
  if (legacyUser && currentUser) {
    const rename = (text: string) => text.replaceAll(LEGACY_DEFAULT_USER.name, currentUser.name);
    next = {
      ...next,
      users: next.users.map((u) =>
        u === legacyUser
          ? {
              ...u,
              name: currentUser.name,
              kana: u.kana === LEGACY_DEFAULT_USER.kana ? currentUser.kana : u.kana,
              email: u.email === LEGACY_DEFAULT_USER.email ? currentUser.email : u.email,
            }
          : u,
      ),
      notifications: next.notifications.map((n) => (n.title.includes(LEGACY_DEFAULT_USER.name) || n.body.includes(LEGACY_DEFAULT_USER.name) ? { ...n, title: rename(n.title), body: rename(n.body) } : n)),
      logs: next.logs.map((l) =>
        l.target.includes(LEGACY_DEFAULT_USER.name) || l.detail?.includes(LEGACY_DEFAULT_USER.name) ? { ...l, target: rename(l.target), detail: l.detail && rename(l.detail) } : l,
      ),
    };
    keys.push('users', 'notifications', 'logs');
  }
  const legacyNoticeTitle = `${LEGACY_SYSTEM_NAME}をリニューアルしました`;
  if (data.notices.some((n) => n.title === legacyNoticeTitle)) {
    next = {
      ...next,
      notices: data.notices.map((n) =>
        n.title === legacyNoticeTitle ? { ...n, title: n.title.replaceAll(LEGACY_SYSTEM_NAME, current), body: n.body.replaceAll(LEGACY_SYSTEM_NAME, current) } : n,
      ),
    };
    keys.push('notices');
  }
  return { data: next, keys };
}

function readStoredUser(users: User[]): string {
  let id: string | null = null;
  try {
    id = localStorage.getItem(USER_KEY);
  } catch {
    /* localStorage が使えない環境 */
  }
  if (id && users.some((u) => u.id === id && u.active)) return id;
  return users.find((u) => u.id === DEFAULT_USER_ID)?.id ?? users[0]?.id ?? DEFAULT_USER_ID;
}

let initPromise: Promise<void> | null = null;

/** 起動時に 1 回だけ呼ぶ */
export function initStore(): Promise<void> {
  if (!initPromise) initPromise = doInit();
  return initPromise;
}

async function doInit() {
  const mode = await probeStorage();
  let data: AppData | null = null;
  if (mode === 'indexeddb') {
    try {
      data = await loadData();
      if (data && data.meta?.schemaVersion !== SCHEMA_VERSION) data = null;
    } catch {
      data = null;
    }
  }
  let seeded = false;
  if (!data) {
    data = generateDemoData(new Date());
    seeded = true;
  }
  const migrated = migrateLegacyNames(data);
  data = normalize(migrated.data);
  set({
    ...data,
    index: new DayIndex(data.reservations, data.blocks),
    storageMode: mode,
    currentUserId: readStoredUser(data.users),
    status: 'ready',
  });
  if (seeded && mode === 'indexeddb') {
    try {
      await saveAll(data);
    } catch (e) {
      set({ lastError: e instanceof Error ? e.message : String(e) });
    }
  } else if (migrated.keys.length) {
    schedulePersist(migrated.keys);
  }
  if (mode === 'indexeddb' && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = async () => {
      // 別タブで変更された → 読み込み直す
      const fresh = await loadData().catch(() => null);
      if (fresh) {
        const d = normalize(fresh);
        set({ ...d, index: new DayIndex(d.reservations, d.blocks) });
      }
    };
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => void flush());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void flush();
    });
  }
}

/* ------------------------------------------------------------------ */
/* ヘルパー                                                             */
/* ------------------------------------------------------------------ */

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

export function getCurrentUser(): User | undefined {
  const s = get();
  return s.users.find((u) => u.id === s.currentUserId);
}

function isAdmin(): boolean {
  return getCurrentUser()?.role === 'admin';
}

function actorId(): string {
  return get().currentUserId;
}

function roomLabel(roomId: string): string {
  const s = get();
  const room = s.rooms.find((r) => r.id === roomId);
  const site = s.sites.find((x) => x.id === room?.siteId);
  return `${site?.name ?? ''} ${room?.name ?? '（削除された会議室）'}`.trim();
}

function describe(r: Pick<Reservation, 'date' | 'start' | 'end' | 'roomId'>): string {
  return `${formatDate(r.date)} ${formatRange(r.start, r.end)} ${roomLabel(r.roomId)}`;
}

function makeLog(action: LogAction, target: string, detail?: string) {
  return { id: newId('log'), at: new Date().toISOString(), userId: actorId(), action, target, detail };
}

const MAX_LOGS = 1000;

function appendLogs(...logs: ReturnType<typeof makeLog>[]) {
  return [...logs.reverse(), ...get().logs].slice(0, MAX_LOGS);
}

function makeNotification(userId: string, kind: NotificationKind, title: string, body: string, link?: string): AppNotification {
  return { id: newId('ntf'), userId, kind, title, body, link, createdAt: new Date().toISOString(), read: false };
}

function adminIds(): string[] {
  return get()
    .users.filter((u) => u.role === 'admin' && u.active)
    .map((u) => u.id);
}

function monthsOf(...lists: Array<Array<Pick<Reservation, 'date'>>>): Set<string> {
  const out = new Set<string>();
  for (const list of lists) for (const r of list) out.add(r.date.slice(0, 7));
  return out;
}

/* ------------------------------------------------------------------ */
/* 予約                                                                */
/* ------------------------------------------------------------------ */

export interface ReservationPayload {
  roomId: string;
  date: string;
  start: number;
  end: number;
  title: string;
  attendees: number;
  organizerId: string;
  participantIds: string[];
  purpose?: Reservation['purpose'];
  external: boolean;
  online: boolean;
  isPrivate: boolean;
  note: string;
}

export interface CreateResult {
  created: Reservation[];
  skipped: string[];
  pending: boolean;
}

/**
 * 予約を作成する（繰り返しの場合は dates に複数日）。
 * 重複する日は skipConflicts=true のとき除外、false のときエラー。
 */
export function createReservations(payload: ReservationPayload, dates: string[], skipConflicts = false): Result<CreateResult> {
  const s = get();
  const room = s.rooms.find((r) => r.id === payload.roomId);
  if (!room) return fail('会議室が見つかりません');
  if (room.status !== 'active') return fail('この会議室は利用停止中です');
  const admin = isAdmin();
  const pending = room.requiresApproval && !admin;
  const now = new Date().toISOString();
  const seriesId = dates.length > 1 ? newId('series') : undefined;
  const created: Reservation[] = [];
  const skipped: string[] = [];
  for (const date of dates) {
    const conflicts = s.index.conflicts({ roomId: room.id, date, start: payload.start, end: payload.end });
    if (conflicts.length) {
      if (skipConflicts) {
        skipped.push(date);
        continue;
      }
      return fail(`${formatDate(date)} ${formatRange(payload.start, payload.end)} は既に予約が入っています`);
    }
    created.push({
      id: newId('rs'),
      roomId: room.id,
      date,
      start: payload.start,
      end: payload.end,
      title: payload.title.trim(),
      attendees: payload.attendees,
      organizerId: payload.organizerId,
      participantIds: payload.participantIds.length ? payload.participantIds : undefined,
      purpose: payload.purpose,
      external: payload.external || undefined,
      online: payload.online || undefined,
      isPrivate: payload.isPrivate || undefined,
      note: payload.note.trim() || undefined,
      status: pending ? 'pending' : 'confirmed',
      seriesId,
      createdAt: now,
      createdBy: actorId(),
    });
  }
  if (!created.length) return fail('予約できる日がありません（すべての日で予約が重なっています）');

  const first = created[0];
  const label = created.length > 1 ? `${describe(first)} ほか全${created.length}回` : describe(first);
  const notifications = [...s.notifications];
  if (pending) {
    const organizer = s.users.find((u) => u.id === payload.organizerId);
    for (const adminId of adminIds()) {
      notifications.unshift(
        makeNotification(adminId, 'approval-request', `承認依頼: ${first.title}`, `${organizer?.name ?? ''} さんから ${label} の予約申請があります`, '/admin/approvals'),
      );
    }
  }
  if (payload.organizerId !== actorId()) {
    notifications.unshift(
      makeNotification(payload.organizerId, 'changed-by-admin', `代理予約されました: ${first.title}`, `${getCurrentUser()?.name ?? '管理者'} さんがあなたの名前で予約しました（${label}）`, `/reservations/${first.id}`),
    );
  }
  const reservations = normalize({ ...s, reservations: [...s.reservations, ...created] }).reservations;
  set({
    ...withIndex({ reservations }),
    notifications,
    logs: appendLogs(makeLog(pending ? '承認申請' : '予約登録', first.title, label)),
  });
  schedulePersist(['logs', 'notifications'], monthsOf(created));
  return ok({ created, skipped, pending });
}

export function updateReservation(id: string, payload: ReservationPayload): Result<{ reservation: Reservation; pending: boolean }> {
  const s = get();
  const before = s.reservations.find((r) => r.id === id);
  if (!before) return fail('予約が見つかりません');
  const room = s.rooms.find((r) => r.id === payload.roomId);
  if (!room) return fail('会議室が見つかりません');
  const conflicts = s.index.conflicts({ roomId: room.id, date: payload.date, start: payload.start, end: payload.end, excludeId: id });
  if (conflicts.length) return fail('選択した時間帯は既に予約が入っています');
  const admin = isAdmin();
  const scheduleChanged =
    before.roomId !== payload.roomId || before.date !== payload.date || before.start !== payload.start || before.end !== payload.end;
  const needsApproval = room.requiresApproval && !admin && (scheduleChanged || before.status === 'pending');
  const after: Reservation = {
    ...before,
    roomId: payload.roomId,
    date: payload.date,
    start: payload.start,
    end: payload.end,
    title: payload.title.trim(),
    attendees: payload.attendees,
    organizerId: payload.organizerId,
    participantIds: payload.participantIds.length ? payload.participantIds : undefined,
    purpose: payload.purpose,
    external: payload.external || undefined,
    online: payload.online || undefined,
    isPrivate: payload.isPrivate || undefined,
    note: payload.note.trim() || undefined,
    status: needsApproval ? 'pending' : before.status === 'pending' && admin ? 'confirmed' : before.status,
    updatedAt: new Date().toISOString(),
  };
  if (after.status === 'confirmed' && before.status === 'pending' && admin) {
    after.decidedAt = after.updatedAt;
    after.decidedBy = actorId();
  }
  const notifications = [...s.notifications];
  if (needsApproval && (scheduleChanged || before.status !== 'pending')) {
    for (const adminId of adminIds()) {
      notifications.unshift(makeNotification(adminId, 'approval-request', `承認依頼（変更）: ${after.title}`, `${describe(after)} への変更申請があります`, '/admin/approvals'));
    }
  }
  if (before.organizerId !== actorId()) {
    notifications.unshift(
      makeNotification(before.organizerId, 'changed-by-admin', `予約が変更されました: ${after.title}`, `${getCurrentUser()?.name ?? '管理者'} さんが予約内容を変更しました（${describe(after)}）`, `/reservations/${id}`),
    );
  }
  const reservations = normalize({ ...s, reservations: s.reservations.map((r) => (r.id === id ? after : r)) }).reservations;
  const changes: string[] = [];
  if (scheduleChanged) changes.push(`${describe(before)} → ${describe(after)}`);
  if (before.title !== after.title) changes.push(`会議名: ${before.title} → ${after.title}`);
  if (before.attendees !== after.attendees) changes.push(`人数: ${before.attendees} → ${after.attendees}名`);
  set({
    ...withIndex({ reservations }),
    notifications,
    logs: appendLogs(makeLog('予約変更', after.title, changes.join(' / ') || '詳細情報を更新')),
  });
  schedulePersist(['logs', 'notifications'], monthsOf([before, after]));
  return ok({ reservation: after, pending: after.status === 'pending' });
}

export type CancelScope = 'single' | 'following' | 'series';

export function cancelReservation(id: string, scope: CancelScope = 'single', reason = ''): Result<number> {
  const s = get();
  const target = s.reservations.find((r) => r.id === id);
  if (!target) return fail('予約が見つかりません');
  const now = new Date();
  const today = toDateStr(now);
  const nowIso = now.toISOString();
  let ids: Set<string>;
  if (scope === 'single' || !target.seriesId) {
    ids = new Set([id]);
  } else {
    ids = new Set(
      s.reservations
        .filter(
          (r) =>
            r.seriesId === target.seriesId &&
            (r.status === 'confirmed' || r.status === 'pending') &&
            r.date >= today &&
            (scope === 'series' || r.date >= target.date),
        )
        .map((r) => r.id),
    );
    ids.add(id);
  }
  const cancelled: Reservation[] = [];
  const reservations = s.reservations.map((r) => {
    if (!ids.has(r.id) || r.status === 'cancelled' || r.status === 'rejected') return r;
    const c: Reservation = { ...r, status: 'cancelled', cancelledAt: nowIso, cancelReason: reason.trim() || undefined, updatedAt: nowIso };
    cancelled.push(c);
    return c;
  });
  if (!cancelled.length) return fail('キャンセルできる予約がありません');
  const notifications = [...s.notifications];
  if (target.organizerId !== actorId()) {
    notifications.unshift(
      makeNotification(
        target.organizerId,
        'cancelled-by-admin',
        `予約がキャンセルされました: ${target.title}`,
        `${getCurrentUser()?.name ?? '管理者'} さんが予約をキャンセルしました（${describe(target)}${cancelled.length > 1 ? ` ほか${cancelled.length - 1}件` : ''}）${reason ? `\n理由: ${reason}` : ''}`,
        `/reservations/${target.id}`,
      ),
    );
  }
  set({
    ...withIndex({ reservations }),
    notifications,
    logs: appendLogs(makeLog('予約キャンセル', target.title, `${describe(target)}${cancelled.length > 1 ? ` ほか${cancelled.length - 1}件` : ''}${reason ? ` 理由: ${reason}` : ''}`)),
  });
  schedulePersist(['logs', 'notifications'], monthsOf(cancelled));
  return ok(cancelled.length);
}

export function approveReservations(ids: string[]): Result<number> {
  const s = get();
  if (!isAdmin()) return fail('承認には管理者権限が必要です');
  const set_ = new Set(ids);
  const nowIso = new Date().toISOString();
  const approved: Reservation[] = [];
  const reservations = s.reservations.map((r) => {
    if (!set_.has(r.id) || r.status !== 'pending') return r;
    const a: Reservation = { ...r, status: 'confirmed', decidedAt: nowIso, decidedBy: actorId(), updatedAt: nowIso };
    approved.push(a);
    return a;
  });
  if (!approved.length) return fail('承認できる予約がありません');
  const notifications = [
    ...approved.map((r) =>
      makeNotification(r.organizerId, 'approved', `予約が承認されました: ${r.title}`, `${describe(r)} の予約が確定しました。`, `/reservations/${r.id}`),
    ),
    ...s.notifications,
  ];
  set({
    ...withIndex({ reservations }),
    notifications,
    logs: appendLogs(...approved.map((r) => makeLog('承認', r.title, describe(r)))),
  });
  schedulePersist(['logs', 'notifications'], monthsOf(approved));
  return ok(approved.length);
}

export function rejectReservation(id: string, reason: string): Result<Reservation> {
  const s = get();
  if (!isAdmin()) return fail('却下には管理者権限が必要です');
  const target = s.reservations.find((r) => r.id === id);
  if (!target || target.status !== 'pending') return fail('承認待ちの予約が見つかりません');
  const nowIso = new Date().toISOString();
  const rejected: Reservation = { ...target, status: 'rejected', decidedAt: nowIso, decidedBy: actorId(), rejectReason: reason.trim() || undefined, updatedAt: nowIso };
  set({
    ...withIndex({ reservations: s.reservations.map((r) => (r.id === id ? rejected : r)) }),
    notifications: [
      makeNotification(target.organizerId, 'rejected', `予約が却下されました: ${target.title}`, `${describe(target)}${reason ? `\n理由: ${reason}` : ''}`, `/reservations/${id}`),
      ...s.notifications,
    ],
    logs: appendLogs(makeLog('却下', target.title, `${describe(target)}${reason ? ` 理由: ${reason}` : ''}`)),
  });
  schedulePersist(['logs', 'notifications'], monthsOf([target]));
  return ok(rejected);
}

/* ------------------------------------------------------------------ */
/* マスター                                                             */
/* ------------------------------------------------------------------ */

export function saveRoom(room: Room): Result<Room> {
  const s = get();
  const exists = s.rooms.some((r) => r.id === room.id);
  const duplicate = s.rooms.find((r) => r.id !== room.id && r.siteId === room.siteId && r.name.trim() === room.name.trim());
  if (duplicate) return fail('同じ拠点に同じ名前の会議室があります');
  const rooms = exists ? s.rooms.map((r) => (r.id === room.id ? room : r)) : [...s.rooms, { ...room, order: Math.max(0, ...s.rooms.map((r) => r.order)) + 1 }];
  set({ rooms, logs: appendLogs(makeLog(exists ? '会議室更新' : '会議室登録', roomLabelFor(room, s.sites))) });
  schedulePersist(['rooms', 'logs']);
  return ok(room);
}

function roomLabelFor(room: Room, sites = get().sites) {
  return `${sites.find((x) => x.id === room.siteId)?.name ?? ''} ${room.name}`.trim();
}

export function deleteRoom(id: string): Result<null> {
  const s = get();
  const room = s.rooms.find((r) => r.id === id);
  if (!room) return fail('会議室が見つかりません');
  const today = toDateStr(new Date());
  const future = s.reservations.filter((r) => r.roomId === id && r.date >= today && (r.status === 'confirmed' || r.status === 'pending'));
  if (future.length) return fail(`今後の予約が${future.length}件あるため削除できません。利用停止にしてください。`);
  const favorites = Object.fromEntries(Object.entries(s.favorites).map(([u, list]) => [u, list.filter((x) => x !== id)]));
  set({
    rooms: s.rooms.filter((r) => r.id !== id),
    favorites,
    logs: appendLogs(makeLog('会議室削除', roomLabelFor(room, s.sites))),
  });
  schedulePersist(['rooms', 'favorites', 'logs']);
  return ok(null);
}

export function saveEquipment(eq: Equipment): Result<Equipment> {
  const s = get();
  const exists = s.equipment.some((e) => e.id === eq.id);
  if (s.equipment.some((e) => e.id !== eq.id && e.name.trim() === eq.name.trim())) return fail('同じ名前の設備があります');
  const equipment = exists ? s.equipment.map((e) => (e.id === eq.id ? eq : e)) : [...s.equipment, { ...eq, order: Math.max(0, ...s.equipment.map((e) => e.order)) + 1 }];
  set({ equipment, logs: appendLogs(makeLog(exists ? '設備更新' : '設備登録', eq.name)) });
  schedulePersist(['equipment', 'logs']);
  return ok(eq);
}

/** 設備の表示順（空室検索の設備条件・会議室の設備一覧の並び）を入れ替える */
export function reorderEquipment(ids: string[]): Result<null> {
  const s = get();
  const pos = new Map(ids.map((id, i) => [id, i + 1]));
  if (!ids.every((id) => s.equipment.some((e) => e.id === id))) return fail('設備が見つかりません');
  const equipment = s.equipment.map((e) => (pos.has(e.id) ? { ...e, order: pos.get(e.id)! } : e));
  set({ equipment, logs: appendLogs(makeLog('設備更新', '表示順', ids.map((id) => s.equipment.find((e) => e.id === id)?.name ?? id).join(' → '))) });
  schedulePersist(['equipment', 'logs']);
  return ok(null);
}

export function deleteEquipment(id: string): Result<number> {
  const s = get();
  const eq = s.equipment.find((e) => e.id === id);
  if (!eq) return fail('設備が見つかりません');
  let affected = 0;
  const rooms = s.rooms.map((r) => {
    if (!r.equipmentIds.includes(id)) return r;
    affected++;
    const notes = { ...(r.equipmentNotes ?? {}) };
    delete notes[id];
    return { ...r, equipmentIds: r.equipmentIds.filter((x) => x !== id), equipmentNotes: notes };
  });
  set({ equipment: s.equipment.filter((e) => e.id !== id), rooms, logs: appendLogs(makeLog('設備削除', eq.name, affected ? `${affected}室から削除` : undefined)) });
  schedulePersist(['equipment', 'rooms', 'logs']);
  return ok(affected);
}

export function saveUser(user: User): Result<User> {
  const s = get();
  const exists = s.users.some((u) => u.id === user.id);
  if (s.users.some((u) => u.id !== user.id && u.email.toLowerCase() === user.email.toLowerCase())) return fail('同じメールアドレスの利用者がいます');
  if (exists && user.id === s.currentUserId && (user.role !== 'admin' || !user.active) && getCurrentUser()?.role === 'admin') {
    const otherAdmins = s.users.filter((u) => u.id !== user.id && u.role === 'admin' && u.active);
    if (!otherAdmins.length) return fail('管理者が1人もいなくなるため変更できません');
  }
  const users = exists ? s.users.map((u) => (u.id === user.id ? user : u)) : [...s.users, user];
  set({ users, logs: appendLogs(makeLog(exists ? '利用者更新' : '利用者登録', user.name)) });
  schedulePersist(['users', 'logs']);
  return ok(user);
}

export function addDepartment(name: string): Result<Department> {
  const s = get();
  const trimmed = name.trim();
  if (!trimmed) return fail('部署名を入力してください');
  if (s.departments.some((d) => d.name === trimmed)) return fail('同じ名前の部署があります');
  const dep = { id: newId('dep'), name: trimmed };
  set({ departments: [...s.departments, dep] });
  schedulePersist(['departments']);
  return ok(dep);
}

export function saveNotice(notice: Notice): Result<Notice> {
  const s = get();
  const exists = s.notices.some((n) => n.id === notice.id);
  const notices = exists ? s.notices.map((n) => (n.id === notice.id ? notice : n)) : [notice, ...s.notices];
  set({ notices, logs: appendLogs(makeLog(exists ? 'お知らせ更新' : 'お知らせ登録', notice.title)) });
  schedulePersist(['notices', 'logs']);
  return ok(notice);
}

export function deleteNotice(id: string): Result<null> {
  const s = get();
  const n = s.notices.find((x) => x.id === id);
  if (!n) return fail('お知らせが見つかりません');
  set({ notices: s.notices.filter((x) => x.id !== id), logs: appendLogs(makeLog('お知らせ削除', n.title)) });
  schedulePersist(['notices', 'logs']);
  return ok(null);
}

export interface BlockInput {
  roomIds: string[];
  dates: string[];
  start: number;
  end: number;
  reason: string;
  /** 重複する予約をキャンセルして予約者に通知する */
  cancelConflicts: boolean;
}

export function addBlocks(input: BlockInput): Result<{ blocks: number; cancelled: number }> {
  const s = get();
  if (!input.roomIds.length || !input.dates.length) return fail('対象の会議室と日付を指定してください');
  if (input.end <= input.start) return fail('終了時刻は開始時刻より後にしてください');
  const groupId = newId('grp');
  const nowIso = new Date().toISOString();
  const blocks: Block[] = [];
  for (const roomId of input.roomIds) {
    for (const date of input.dates) {
      blocks.push({ id: newId('blk'), roomId, date, start: input.start, end: input.end, reason: input.reason.trim() || '利用停止', groupId, createdBy: actorId(), createdAt: nowIso });
    }
  }
  // 既に終わった予約（今日の過去の時間帯など）はキャンセルの対象にしない
  const today = toDateStr(new Date());
  const nowMin = nowMinutes(new Date());
  const affected = s.reservations.filter(
    (r) =>
      (r.status === 'confirmed' || r.status === 'pending') &&
      input.roomIds.includes(r.roomId) &&
      input.dates.includes(r.date) &&
      r.start < input.end &&
      input.start < r.end &&
      (r.date > today || (r.date === today && r.end > nowMin)),
  );
  if (affected.length && !input.cancelConflicts) return fail(`重複する予約が${affected.length}件あります`);
  const affectedIds = new Set(affected.map((r) => r.id));
  const reason = `利用停止（${input.reason.trim() || 'メンテナンス'}）のため`;
  const reservations = affected.length
    ? s.reservations.map((r) => (affectedIds.has(r.id) ? { ...r, status: 'cancelled' as const, cancelledAt: nowIso, cancelReason: reason, updatedAt: nowIso } : r))
    : s.reservations;
  const notifications = [
    ...affected.map((r) =>
      makeNotification(r.organizerId, 'blocked', `予約がキャンセルされました: ${r.title}`, `${describe(r)} は${reason}キャンセルされました。別の会議室を予約してください。`, `/reservations/${r.id}`),
    ),
    ...s.notifications,
  ];
  const label = input.roomIds.map((id) => roomLabel(id)).join('、');
  set({
    ...withIndex({ reservations, blocks: [...s.blocks, ...blocks] }),
    notifications,
    logs: appendLogs(
      makeLog('利用停止設定', label, `${formatDate(input.dates[0])}${input.dates.length > 1 ? `〜${formatDate(input.dates[input.dates.length - 1])}` : ''} ${formatRange(input.start, input.end)} ${input.reason}${affected.length ? `（予約${affected.length}件をキャンセル）` : ''}`),
    ),
  });
  schedulePersist(['blocks', 'notifications', 'logs'], monthsOf(affected));
  return ok({ blocks: blocks.length, cancelled: affected.length });
}

export function deleteBlocks(ids: string[]): Result<number> {
  const s = get();
  const target = new Set(ids);
  const removed = s.blocks.filter((b) => target.has(b.id));
  if (!removed.length) return fail('利用停止が見つかりません');
  set({
    ...withIndex({ blocks: s.blocks.filter((b) => !target.has(b.id)) }),
    logs: appendLogs(makeLog('利用停止解除', [...new Set(removed.map((b) => roomLabel(b.roomId)))].join('、'), `${removed.length}件`)),
  });
  schedulePersist(['blocks', 'logs']);
  return ok(removed.length);
}

const SETTING_LABELS: Partial<Record<keyof Settings, string>> = {
  orgName: '組織名',
  systemName: 'システム名',
  openTime: '予約開始時刻',
  closeTime: '予約終了時刻',
  coreStart: '稼働率の基準開始',
  coreEnd: '稼働率の基準終了',
  slotMinutes: '時間単位',
  maxAdvanceDays: '予約可能期間',
  maxDurationMinutes: '最大利用時間',
  allowWeekendHoliday: '土日祝の予約',
  defaultDuration: '既定の利用時間',
};

export function updateSettings(patch: Partial<Settings>): Result<Settings> {
  const s = get();
  const next = { ...s.settings, ...patch };
  if (next.openTime >= next.closeTime) return fail('予約可能時間帯の終了は開始より後にしてください');
  if (next.coreStart >= next.coreEnd) return fail('稼働率の基準時間帯の終了は開始より後にしてください');
  const changed = (Object.keys(patch) as Array<keyof Settings>).filter((k) => patch[k] !== s.settings[k]);
  if (!changed.length) return ok(next);
  set({ settings: next, logs: appendLogs(makeLog('設定変更', changed.map((k) => SETTING_LABELS[k] ?? k).join('、'))) });
  schedulePersist(['settings', 'logs']);
  return ok(next);
}

/* ------------------------------------------------------------------ */
/* 利用者ごとの状態                                                      */
/* ------------------------------------------------------------------ */

export function switchUser(id: string) {
  const s = get();
  if (!s.users.some((u) => u.id === id && u.active)) return;
  try {
    localStorage.setItem(USER_KEY, id);
  } catch {
    /* noop */
  }
  set({ currentUserId: id });
}

export function toggleFavorite(roomId: string) {
  const s = get();
  const list = s.favorites[s.currentUserId] ?? [];
  const next = list.includes(roomId) ? list.filter((x) => x !== roomId) : [...list, roomId];
  set({ favorites: { ...s.favorites, [s.currentUserId]: next } });
  schedulePersist(['favorites']);
}

export function markNotificationsRead(ids?: string[]) {
  const s = get();
  const target = ids ? new Set(ids) : null;
  let changed = false;
  const notifications = s.notifications.map((n) => {
    if (n.userId !== s.currentUserId || n.read || (target && !target.has(n.id))) return n;
    changed = true;
    return { ...n, read: true };
  });
  if (!changed) return;
  set({ notifications });
  schedulePersist(['notifications']);
}

export function markNoticeRead(id: string) {
  const s = get();
  const list = s.noticeReads[s.currentUserId] ?? [];
  if (list.includes(id)) return;
  set({ noticeReads: { ...s.noticeReads, [s.currentUserId]: [...list, id] } });
  schedulePersist(['noticeReads']);
}

/* ------------------------------------------------------------------ */
/* データ管理                                                           */
/* ------------------------------------------------------------------ */

export async function resetDemoData(): Promise<void> {
  const data = normalize(generateDemoData(new Date()));
  const currentUserId = data.users.some((u) => u.id === get().currentUserId) ? get().currentUserId : DEFAULT_USER_ID;
  const logs = [{ id: newId('log'), at: new Date().toISOString(), userId: currentUserId, action: 'データ初期化' as const, target: 'デモデータ', detail: '初期状態に戻しました' }, ...data.logs];
  const full = { ...data, logs };
  dirtyKeys.clear();
  dirtyMonths.clear();
  set({ ...full, index: new DayIndex(full.reservations, full.blocks), currentUserId });
  if (get().storageMode === 'indexeddb') {
    await saveAll(full);
    channel?.postMessage({ type: 'changed', keys: SIMPLE_KEYS });
  }
}

export function exportData(): string {
  const s = get();
  const data: AppData = {
    sites: s.sites,
    rooms: s.rooms,
    equipment: s.equipment,
    departments: s.departments,
    users: s.users,
    reservations: s.reservations,
    blocks: s.blocks,
    notices: s.notices,
    notifications: s.notifications,
    logs: s.logs,
    settings: s.settings,
    favorites: s.favorites,
    noticeReads: s.noticeReads,
    meta: s.meta,
  };
  return JSON.stringify({ format: 'meeting-room-reservation', exportedAt: new Date().toISOString(), data });
}

export async function importData(json: string): Promise<Result<{ reservations: number }>> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return fail('JSON の形式が正しくありません');
  }
  const data = (parsed as { data?: AppData })?.data;
  if (!data || (parsed as { format?: string }).format !== 'meeting-room-reservation') return fail('このシステムで書き出したファイルではありません');
  const arrays: Array<keyof AppData> = ['sites', 'rooms', 'equipment', 'departments', 'users', 'reservations', 'blocks', 'notices', 'notifications', 'logs'];
  for (const k of arrays) if (!Array.isArray(data[k])) return fail(`データが不足しています（${k}）`);
  if (typeof data.settings !== 'object' || !data.settings) return fail('データが不足しています（settings）');
  if (!data.users.some((u) => u.role === 'admin')) return fail('管理者が含まれていないデータは取り込めません');
  const normalized = normalize({ ...emptyData(), ...data, meta: { schemaVersion: SCHEMA_VERSION, seededOn: data.meta?.seededOn ?? toDateStr(new Date()), orgNameApplied: true } });
  const currentUserId = normalized.users.some((u) => u.id === get().currentUserId) ? get().currentUserId : normalized.users.find((u) => u.role === 'admin')!.id;
  const withLog = { ...normalized, logs: [{ id: newId('log'), at: new Date().toISOString(), userId: currentUserId, action: 'データ取込' as const, target: 'バックアップファイル', detail: `予約 ${normalized.reservations.length}件` }, ...normalized.logs] };
  dirtyKeys.clear();
  dirtyMonths.clear();
  set({ ...withLog, index: new DayIndex(withLog.reservations, withLog.blocks), currentUserId });
  if (get().storageMode === 'indexeddb') {
    await saveAll(withLog);
    channel?.postMessage({ type: 'changed', keys: SIMPLE_KEYS });
  }
  return ok({ reservations: withLog.reservations.length });
}
