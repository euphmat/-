import { isOffDay } from './holidays';
import { addDays, addMonthStr, dayOfWeek, diffDays, eachDay, monthEnd, monthOf, monthStart, type MonthStr } from './time';
import type { DateStr, Department, Reservation, Room, RoomType, Settings, User } from './types';
import { ROOM_TYPES } from './types';

export type StatsSettings = Pick<Settings, 'coreStart' | 'coreEnd' | 'openTime' | 'closeTime'>;

/** 予約が稼働実績としてカウントされるか（確定のみ） */
const isUsed = (r: Reservation) => r.status === 'confirmed';
/** 予約件数としてカウントされるか（確定 + 承認待ち） */
const isCounted = (r: Reservation) => r.status === 'confirmed' || r.status === 'pending';

export function businessDays(from: DateStr, to: DateStr): DateStr[] {
  return eachDay(from, to).filter((d) => !isOffDay(d));
}

function coreOverlap(r: Reservation, s: StatsSettings): number {
  return Math.max(0, Math.min(r.end, s.coreEnd) - Math.max(r.start, s.coreStart));
}

export function inScope(reservations: Reservation[], roomIds: Set<string>, from: DateStr, to: DateStr): Reservation[] {
  return reservations.filter((r) => r.date >= from && r.date <= to && roomIds.has(r.roomId));
}

export interface PeriodStats {
  from: DateStr;
  to: DateStr;
  /** 予約件数（確定・承認待ち） */
  reservations: number;
  cancelled: number;
  /** キャンセル率（0〜1） */
  cancelRate: number;
  /** 利用時間合計（分・確定のみ） */
  usedMinutes: number;
  /** 稼働率（0〜1）: コアタイム内の利用時間 ÷（会議室数 × 営業日数 × コアタイム） */
  utilization: number;
  /** 会議室1室・1営業日あたりの平均利用時間（時間） */
  avgHoursPerRoomDay: number;
  businessDays: number;
  rooms: number;
}

export function periodStats(
  reservations: Reservation[],
  rooms: Room[],
  from: DateStr,
  to: DateStr,
  settings: StatsSettings,
): PeriodStats {
  const roomIds = new Set(rooms.map((r) => r.id));
  const list = inScope(reservations, roomIds, from, to);
  const days = businessDays(from, to).length;
  let counted = 0;
  let cancelled = 0;
  let used = 0;
  let core = 0;
  for (const r of list) {
    if (isCounted(r)) counted++;
    if (r.status === 'cancelled') cancelled++;
    if (isUsed(r)) {
      used += r.end - r.start;
      if (!isOffDay(r.date)) core += coreOverlap(r, settings);
    }
  }
  const coreLen = settings.coreEnd - settings.coreStart;
  const capacity = rooms.length * days * coreLen;
  const roomDays = rooms.length * days;
  return {
    from,
    to,
    reservations: counted,
    cancelled,
    cancelRate: counted + cancelled > 0 ? cancelled / (counted + cancelled) : 0,
    usedMinutes: used,
    utilization: capacity > 0 ? Math.min(1, core / capacity) : 0,
    avgHoursPerRoomDay: roomDays > 0 ? used / roomDays / 60 : 0,
    businessDays: days,
    rooms: rooms.length,
  };
}

/** 月の集計期間（当月は today まで） */
export function monthRange(month: MonthStr, today: DateStr): { from: DateStr; to: DateStr; partial: boolean } {
  const from = monthStart(month);
  const end = monthEnd(month);
  if (monthOf(today) === month) return { from, to: today, partial: today < end };
  return { from, to: end, partial: false };
}

/**
 * 集計中の月と比べる前月の期間の終わり。
 * 曜日や祝日で営業日数が変わらないよう、前月も「同じ営業日数」が経過した日までを比較対象にする
 * （例: 12/1〜12/10 が 8 営業日なら、前月は 11/1 から 8 営業日目まで）。
 */
export function comparisonEnd(from: DateStr, to: DateStr, prevFrom: DateStr, prevMonthEnd: DateStr): DateStr {
  const target = eachDay(from, to).filter((d) => !isOffDay(d)).length;
  if (target === 0) {
    const sameLength = addDays(prevFrom, diffDays(from, to));
    return sameLength < prevMonthEnd ? sameLength : prevMonthEnd;
  }
  let count = 0;
  for (const d of eachDay(prevFrom, prevMonthEnd)) {
    if (!isOffDay(d)) count++;
    if (count === target) return d;
  }
  return prevMonthEnd;
}

export interface MonthPoint extends PeriodStats {
  month: MonthStr;
  partial: boolean;
}

export function monthlyTrend(
  reservations: Reservation[],
  rooms: Room[],
  endMonth: MonthStr,
  months: number,
  settings: StatsSettings,
  today: DateStr,
): MonthPoint[] {
  const out: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const m = addMonthStr(endMonth, -i);
    const { from, to, partial } = monthRange(m, today);
    out.push({ month: m, partial, ...periodStats(reservations, rooms, from, to, settings) });
  }
  return out;
}

export interface RoomStat {
  room: Room;
  reservations: number;
  cancelled: number;
  usedMinutes: number;
  utilization: number;
  /** 平均利用人数 */
  avgAttendees: number;
  /** 定員充足率（平均利用人数 ÷ 定員） */
  seatRate: number;
}

export function roomStats(
  reservations: Reservation[],
  rooms: Room[],
  from: DateStr,
  to: DateStr,
  settings: StatsSettings,
): RoomStat[] {
  const days = businessDays(from, to).length;
  const coreLen = settings.coreEnd - settings.coreStart;
  const map = new Map<string, { n: number; c: number; used: number; core: number; att: number; usedN: number }>();
  for (const room of rooms) map.set(room.id, { n: 0, c: 0, used: 0, core: 0, att: 0, usedN: 0 });
  for (const r of reservations) {
    if (r.date < from || r.date > to) continue;
    const s = map.get(r.roomId);
    if (!s) continue;
    if (isCounted(r)) s.n++;
    if (r.status === 'cancelled') s.c++;
    if (isUsed(r)) {
      s.used += r.end - r.start;
      if (!isOffDay(r.date)) s.core += coreOverlap(r, settings);
      s.att += r.attendees;
      s.usedN++;
    }
  }
  return rooms.map((room) => {
    const s = map.get(room.id)!;
    const avgAttendees = s.usedN > 0 ? s.att / s.usedN : 0;
    return {
      room,
      reservations: s.n,
      cancelled: s.c,
      usedMinutes: s.used,
      utilization: days > 0 ? Math.min(1, s.core / (days * coreLen)) : 0,
      avgAttendees,
      seatRate: room.capacity > 0 ? avgAttendees / room.capacity : 0,
    };
  });
}

export interface DepartmentStat {
  department: Department;
  reservations: number;
  cancelled: number;
  usedMinutes: number;
  /** 利用時間のシェア（0〜1） */
  share: number;
  cancelRate: number;
}

export function departmentStats(
  reservations: Reservation[],
  rooms: Room[],
  users: User[],
  departments: Department[],
  from: DateStr,
  to: DateStr,
): DepartmentStat[] {
  const roomIds = new Set(rooms.map((r) => r.id));
  const deptOf = new Map(users.map((u) => [u.id, u.departmentId]));
  const acc = new Map<string, { n: number; c: number; used: number }>();
  for (const d of departments) acc.set(d.id, { n: 0, c: 0, used: 0 });
  let total = 0;
  for (const r of inScope(reservations, roomIds, from, to)) {
    const dep = deptOf.get(r.organizerId);
    const s = dep ? acc.get(dep) : undefined;
    if (!s) continue;
    if (isCounted(r)) s.n++;
    if (r.status === 'cancelled') s.c++;
    if (isUsed(r)) {
      s.used += r.end - r.start;
      total += r.end - r.start;
    }
  }
  return departments
    .map((department) => {
      const s = acc.get(department.id)!;
      return {
        department,
        reservations: s.n,
        cancelled: s.c,
        usedMinutes: s.used,
        share: total > 0 ? s.used / total : 0,
        cancelRate: s.n + s.c > 0 ? s.c / (s.n + s.c) : 0,
      };
    })
    .sort((a, b) => b.usedMinutes - a.usedMinutes);
}

export interface TypeStat {
  type: RoomType;
  reservations: number;
  share: number;
}

export function typeBreakdown(reservations: Reservation[], rooms: Room[], from: DateStr, to: DateStr): TypeStat[] {
  const typeOf = new Map(rooms.map((r) => [r.id, r.type]));
  const counts = new Map<RoomType, number>(ROOM_TYPES.map((t) => [t, 0]));
  let total = 0;
  for (const r of reservations) {
    if (r.date < from || r.date > to || !isCounted(r)) continue;
    const t = typeOf.get(r.roomId);
    if (!t) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1);
    total++;
  }
  return ROOM_TYPES.map((type) => ({
    type,
    reservations: counts.get(type) ?? 0,
    share: total > 0 ? (counts.get(type) ?? 0) / total : 0,
  }));
}

export interface Heatmap {
  /** 行: 月〜金（0〜4） */
  weekdays: number[];
  /** 列: 時（例: 8〜20） */
  hours: number[];
  /** values[weekdayIdx][hourIdx] = 稼働率（0〜1） */
  values: number[][];
  /** 時間帯ごとの平均稼働率 */
  hourly: number[];
}

/** 曜日 × 時間帯の稼働率（営業日のみ） */
export function hourlyHeatmap(
  reservations: Reservation[],
  rooms: Room[],
  from: DateStr,
  to: DateStr,
  settings: StatsSettings,
): Heatmap {
  const firstHour = Math.floor(settings.openTime / 60);
  const lastHour = Math.ceil(settings.closeTime / 60) - 1;
  const hours: number[] = [];
  for (let h = firstHour; h <= lastHour; h++) hours.push(h);
  const weekdays = [1, 2, 3, 4, 5];
  const dayCount = new Map<number, number>(weekdays.map((w) => [w, 0]));
  for (const d of businessDays(from, to)) {
    const w = dayOfWeek(d);
    dayCount.set(w, (dayCount.get(w) ?? 0) + 1);
  }
  const used = weekdays.map(() => hours.map(() => 0));
  const roomIds = new Set(rooms.map((r) => r.id));
  for (const r of inScope(reservations, roomIds, from, to)) {
    if (!isUsed(r) || isOffDay(r.date)) continue;
    const wi = weekdays.indexOf(dayOfWeek(r.date));
    if (wi < 0) continue;
    for (let hi = 0; hi < hours.length; hi++) {
      const hs = hours[hi] * 60;
      const ov = Math.max(0, Math.min(r.end, hs + 60) - Math.max(r.start, hs));
      if (ov > 0) used[wi][hi] += ov;
    }
  }
  const values = weekdays.map((w, wi) =>
    hours.map((_, hi) => {
      const cap = (dayCount.get(w) ?? 0) * rooms.length * 60;
      return cap > 0 ? Math.min(1, used[wi][hi] / cap) : 0;
    }),
  );
  const hourly = hours.map((_, hi) => {
    const cap = weekdays.reduce((s, w) => s + (dayCount.get(w) ?? 0), 0) * rooms.length * 60;
    const u = used.reduce((s, row) => s + row[hi], 0);
    return cap > 0 ? Math.min(1, u / cap) : 0;
  });
  return { weekdays, hours, values, hourly };
}

/** 前期比（ポイント差・比率差の表示用） */
export function delta(current: number, previous: number): number {
  return current - previous;
}

export function ratioChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return (current - previous) / previous;
}
