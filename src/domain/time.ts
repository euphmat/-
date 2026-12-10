import type { DateStr, Minutes } from './types';

export const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'] as const;

export const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Date → "YYYY-MM-DD"（ローカル時刻基準） */
export function toDateStr(d: Date): DateStr {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateStr(s: unknown): s is DateStr {
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toDateStr(d) === s;
}

/** "YYYY-MM-DD" → ローカル 0:00 の Date */
export function parseDateStr(s: DateStr): Date {
  const m = DATE_RE.exec(s);
  if (!m) throw new Error(`Invalid date string: ${s}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function todayStr(now: Date = new Date()): DateStr {
  return toDateStr(now);
}

export function addDays(s: DateStr, n: number): DateStr {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

/** 月を加算（月末日は丸める: 1/31 + 1か月 → 2/28） */
export function addMonths(s: DateStr, n: number): DateStr {
  const d = parseDateStr(s);
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = daysInMonth(target.getFullYear(), target.getMonth() + 1);
  target.setDate(Math.min(day, last));
  return toDateStr(target);
}

/** b - a（日数） */
export function diffDays(a: DateStr, b: DateStr): number {
  const da = parseDateStr(a);
  const db = parseDateStr(b);
  // 夏時間のある環境でもずれないよう UTC で比較
  const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
  const ub = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
  return Math.round((ub - ua) / 86_400_000);
}

export function dayOfWeek(s: DateStr): number {
  return parseDateStr(s).getDay();
}

export function isWeekend(s: DateStr): boolean {
  const w = dayOfWeek(s);
  return w === 0 || w === 6;
}

/** 月曜始まりの週の初日 */
export function startOfWeek(s: DateStr): DateStr {
  const w = dayOfWeek(s);
  const offset = (w + 6) % 7;
  return addDays(s, -offset);
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

/** "YYYY-MM" */
export type MonthStr = string;

export function monthOf(s: DateStr): MonthStr {
  return s.slice(0, 7);
}

export function monthStart(m: MonthStr): DateStr {
  return `${m}-01`;
}

export function monthEnd(m: MonthStr): DateStr {
  const [y, mo] = m.split('-').map(Number);
  return `${m}-${pad2(daysInMonth(y, mo))}`;
}

export function addMonthStr(m: MonthStr, n: number): MonthStr {
  return monthOf(addMonths(monthStart(m), n));
}

/** from〜to（両端含む）の日付配列 */
export function eachDay(from: DateStr, to: DateStr): DateStr[] {
  const out: DateStr[] = [];
  if (from > to) return out;
  let cur = from;
  // 安全のため最大 3 年分
  for (let i = 0; i < 1200 && cur <= to; i++) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function minutesToTime(m: Minutes): string {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}:${pad2(mm)}`;
}

export function minutesToTime2(m: Minutes): string {
  const h = Math.floor(m / 60);
  return `${pad2(h)}:${pad2(m % 60)}`;
}

export function timeToMinutes(t: string): Minutes {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatRange(start: Minutes, end: Minutes): string {
  return `${minutesToTime(start)}〜${minutesToTime(end)}`;
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min}分`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}時間${m}分` : `${h}時間`;
}

/** 2026/12/10 (木) */
export function formatDate(s: DateStr, withWeekday = true): string {
  const d = parseDateStr(s);
  const base = `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
  return withWeekday ? `${base} (${WEEKDAYS_JA[d.getDay()]})` : base;
}

/** 2026年12月10日（木） */
export function formatDateLong(s: DateStr, withWeekday = true): string {
  const d = parseDateStr(s);
  const base = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  return withWeekday ? `${base}（${WEEKDAYS_JA[d.getDay()]}）` : base;
}

/** 12/10 (木) */
export function formatDateShort(s: DateStr, withWeekday = true): string {
  const d = parseDateStr(s);
  const base = `${d.getMonth() + 1}/${d.getDate()}`;
  return withWeekday ? `${base} (${WEEKDAYS_JA[d.getDay()]})` : base;
}

/** 2026年12月 */
export function formatMonth(m: MonthStr): string {
  const [y, mo] = m.split('-').map(Number);
  return `${y}年${mo}月`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${toDateStr(d).replaceAll('-', '/')} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function nowMinutes(now: Date = new Date()): Minutes {
  return now.getHours() * 60 + now.getMinutes();
}

/** 半開区間 [aStart, aEnd) と [bStart, bEnd) が重なるか */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** n を step の倍数に切り上げ */
export function ceilTo(n: number, step: number): number {
  return Math.ceil(n / step) * step;
}

export function floorTo(n: number, step: number): number {
  return Math.floor(n / step) * step;
}

/** 時刻選択肢（open〜close を step 刻み） */
export function timeOptions(open: Minutes, close: Minutes, step: number): Minutes[] {
  const out: Minutes[] = [];
  for (let t = open; t <= close; t += step) out.push(t);
  return out;
}

/** 相対表現（例: 3分前, 2時間前, 昨日） */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const diff = now.getTime() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'たった今';
  if (min < 60) return `${min}分前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}時間前`;
  const days = diffDays(toDateStr(d), toDateStr(now));
  if (days === 1) return '昨日';
  if (days < 7) return `${days}日前`;
  return formatDate(toDateStr(d), false);
}

/** 挨拶文 */
export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h >= 4 && h < 11) return 'おはようございます';
  if (h >= 11 && h < 18) return 'こんにちは';
  return 'こんばんは';
}
