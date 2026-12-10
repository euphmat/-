import { ceilTo, floorTo, overlaps } from './time';
import type { Block, DateStr, Minutes, Reservation, Room, Settings } from './types';

export interface TimeRange {
  start: Minutes;
  end: Minutes;
}

/** 枠を占有する予約（確定・承認待ち） */
export function isBlocking(r: Pick<Reservation, 'status'>): boolean {
  return r.status === 'confirmed' || r.status === 'pending';
}

export type Conflict =
  | { kind: 'reservation'; reservation: Reservation }
  | { kind: 'block'; block: Block };

export interface SlotQuery {
  roomId: string;
  date: DateStr;
  start: Minutes;
  end: Minutes;
  /** 変更時は自分自身を除外 */
  excludeId?: string;
}

/**
 * 日付ごとの索引。大量の予約から高速に検索するために使う。
 */
export class DayIndex {
  private byDate = new Map<DateStr, Reservation[]>();
  private blocksByDate = new Map<DateStr, Block[]>();

  constructor(reservations: Reservation[], blocks: Block[] = []) {
    for (const r of reservations) {
      const list = this.byDate.get(r.date);
      if (list) list.push(r);
      else this.byDate.set(r.date, [r]);
    }
    for (const b of blocks) {
      const list = this.blocksByDate.get(b.date);
      if (list) list.push(b);
      else this.blocksByDate.set(b.date, [b]);
    }
    for (const list of this.byDate.values()) list.sort((a, b) => a.start - b.start);
  }

  reservationsOn(date: DateStr): Reservation[] {
    return this.byDate.get(date) ?? [];
  }

  blocksOn(date: DateStr): Block[] {
    return this.blocksByDate.get(date) ?? [];
  }

  roomReservations(roomId: string, date: DateStr): Reservation[] {
    return this.reservationsOn(date).filter((r) => r.roomId === roomId);
  }

  roomBlocks(roomId: string, date: DateStr): Block[] {
    return this.blocksOn(date).filter((b) => b.roomId === roomId);
  }

  conflicts(q: SlotQuery): Conflict[] {
    const out: Conflict[] = [];
    for (const r of this.reservationsOn(q.date)) {
      if (r.roomId !== q.roomId || r.id === q.excludeId || !isBlocking(r)) continue;
      if (overlaps(q.start, q.end, r.start, r.end)) out.push({ kind: 'reservation', reservation: r });
    }
    for (const b of this.blocksOn(q.date)) {
      if (b.roomId !== q.roomId) continue;
      if (overlaps(q.start, q.end, b.start, b.end)) out.push({ kind: 'block', block: b });
    }
    return out;
  }

  isFree(q: SlotQuery): boolean {
    return this.conflicts(q).length === 0;
  }

  /** 部屋のその日の占有区間（予約 + 利用停止）を結合して返す */
  busyRanges(roomId: string, date: DateStr, excludeId?: string): TimeRange[] {
    const ranges: TimeRange[] = [];
    for (const r of this.reservationsOn(date)) {
      if (r.roomId === roomId && r.id !== excludeId && isBlocking(r)) ranges.push({ start: r.start, end: r.end });
    }
    for (const b of this.blocksOn(date)) {
      if (b.roomId === roomId) ranges.push({ start: b.start, end: b.end });
    }
    return mergeRanges(ranges);
  }
}

/** 予約配列から都度検索（少量データ・テスト用） */
export function findConflicts(q: SlotQuery, reservations: Reservation[], blocks: Block[] = []): Conflict[] {
  return new DayIndex(
    reservations.filter((r) => r.date === q.date && r.roomId === q.roomId),
    blocks.filter((b) => b.date === q.date && b.roomId === q.roomId),
  ).conflicts(q);
}

export function mergeRanges(ranges: TimeRange[]): TimeRange[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const out: TimeRange[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else out.push({ ...r });
  }
  return out;
}

/** open〜close のうち busy 以外の空き区間（minLength 分以上） */
export function freeRanges(busy: TimeRange[], open: Minutes, close: Minutes, minLength = 1): TimeRange[] {
  const out: TimeRange[] = [];
  let cursor = open;
  for (const b of mergeRanges(busy)) {
    if (b.end <= open || b.start >= close) continue;
    if (b.start > cursor && b.start - cursor >= minLength) out.push({ start: cursor, end: Math.min(b.start, close) });
    cursor = Math.max(cursor, b.end);
  }
  if (close - cursor >= minLength) out.push({ start: cursor, end: close });
  return out;
}

/**
 * 希望時間に近い空き時間の候補（同じ会議室・同じ利用時間）。
 * 希望開始時刻からの距離が近い順に返す。
 */
export function suggestTimes(params: {
  busy: TimeRange[];
  desiredStart: Minutes;
  duration: Minutes;
  settings: Pick<Settings, 'openTime' | 'closeTime' | 'slotMinutes'>;
  /** これより前の開始は不可（当日の現在時刻など） */
  earliest?: Minutes;
  limit?: number;
}): TimeRange[] {
  const { busy, desiredStart, duration, settings, limit = 3 } = params;
  const step = settings.slotMinutes;
  const earliest = Math.max(settings.openTime, params.earliest ?? settings.openTime);
  const candidates: TimeRange[] = [];
  for (let s = settings.openTime; s + duration <= settings.closeTime; s += step) {
    if (s < earliest) continue;
    const e = s + duration;
    if (busy.some((b) => overlaps(s, e, b.start, b.end))) continue;
    candidates.push({ start: s, end: e });
  }
  candidates.sort((a, b) => Math.abs(a.start - desiredStart) - Math.abs(b.start - desiredStart) || a.start - b.start);
  // 似たような候補（30分以内）が並ばないよう間引く
  const picked: TimeRange[] = [];
  for (const c of candidates) {
    if (c.start === desiredStart) continue;
    if (picked.some((p) => Math.abs(p.start - c.start) < 30)) continue;
    picked.push(c);
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => a.start - b.start);
}

/**
 * 同じ時間帯に空いている代わりの会議室。
 * 同じ拠点・必要人数を満たす部屋を、定員が近い順に返す。
 */
export function suggestRooms(params: {
  index: DayIndex;
  rooms: Room[];
  baseRoom: Room;
  date: DateStr;
  start: Minutes;
  end: Minutes;
  attendees: number;
  limit?: number;
}): Room[] {
  const { index, rooms, baseRoom, date, start, end, attendees, limit = 3 } = params;
  return rooms
    .filter(
      (r) =>
        r.id !== baseRoom.id &&
        r.siteId === baseRoom.siteId &&
        r.status === 'active' &&
        r.capacity >= Math.max(1, attendees) &&
        index.isFree({ roomId: r.id, date, start, end }),
    )
    .sort((a, b) => a.capacity - b.capacity || a.order - b.order)
    .slice(0, limit);
}

export type PickResult = { ok: true; start: Minutes; end: Minutes } | { ok: false; reason: 'past' | 'busy' | 'short' };

/**
 * タイムライン上のクリック／ドラッグ操作から予約する時間帯を決める。
 * - アンカー（押した位置）を含む空き区間の中に収める
 * - クリックのみの場合は既定の利用時間を確保（後ろが詰まっていれば前に広げる）
 */
export function pickRange(params: {
  busy: TimeRange[];
  anchor: Minutes;
  current: Minutes;
  moved: boolean;
  /** これより前は予約不可（当日の現在時刻など）。過去日は Infinity */
  earliest: Minutes;
  settings: Pick<Settings, 'openTime' | 'closeTime' | 'slotMinutes' | 'defaultDuration'>;
}): PickResult {
  const { busy, anchor, current, moved, settings } = params;
  const slot = settings.slotMinutes;
  const earliest = Math.max(params.earliest, settings.openTime);
  if (earliest >= settings.closeTime || anchor < floorTo(earliest, slot)) return { ok: false, reason: 'past' };
  if (busy.some((r) => r.start <= anchor && anchor < r.end)) return { ok: false, reason: 'busy' };
  const segStart = Math.max(earliest, ...busy.filter((r) => r.end <= anchor).map((r) => r.end));
  const segEnd = Math.min(settings.closeTime, ...busy.filter((r) => r.start > anchor).map((r) => r.start));
  let start = Math.max(ceilTo(segStart, slot), floorTo(Math.min(anchor, current), slot));
  let end = moved ? ceilTo(Math.max(anchor, current), slot) : start + settings.defaultDuration;
  end = Math.min(end, floorTo(segEnd, slot));
  if (!moved && end - start < settings.defaultDuration) {
    start = Math.max(ceilTo(segStart, slot), end - settings.defaultDuration);
  }
  if (end - start < slot) return { ok: false, reason: 'short' };
  return { ok: true, start, end };
}

export type RoomNowState =
  | { state: 'free'; next?: Reservation }
  | { state: 'busy'; current: Reservation }
  | { state: 'blocked'; block: Block }
  | { state: 'suspended' };

/** 指定時刻の会議室の状態 */
export function roomStateAt(room: Room, index: DayIndex, date: DateStr, minute: Minutes): RoomNowState {
  if (room.status !== 'active') return { state: 'suspended' };
  const block = index.roomBlocks(room.id, date).find((b) => b.start <= minute && minute < b.end);
  if (block) return { state: 'blocked', block };
  const list = index.roomReservations(room.id, date).filter((r) => r.status === 'confirmed');
  const current = list.find((r) => r.start <= minute && minute < r.end);
  if (current) return { state: 'busy', current };
  const next = list.find((r) => r.start > minute);
  return { state: 'free', next };
}
