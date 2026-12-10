import { addDays, dayOfWeek, pad2 } from './time';
import type { DateStr } from './types';

/**
 * 日本の国民の祝日（「国民の祝日に関する法律」に基づく計算）。
 * 2022年以降の現行ルールで算出する（春分・秋分は 1980〜2099 年の近似式）。
 * 振替休日・国民の休日にも対応。
 */

const cache = new Map<number, Map<DateStr, string>>();

function ds(y: number, m: number, d: number): DateStr {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** m 月の第 n 月曜日 */
function nthMonday(y: number, m: number, n: number): number {
  const first = new Date(y, m - 1, 1).getDay();
  const firstMonday = 1 + ((8 - first) % 7);
  return firstMonday + (n - 1) * 7;
}

function vernalEquinoxDay(y: number): number {
  return Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
}

function autumnalEquinoxDay(y: number): number {
  return Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
}

export function holidaysOfYear(year: number): Map<DateStr, string> {
  const hit = cache.get(year);
  if (hit) return hit;

  const base = new Map<DateStr, string>();
  base.set(ds(year, 1, 1), '元日');
  base.set(ds(year, 1, nthMonday(year, 1, 2)), '成人の日');
  base.set(ds(year, 2, 11), '建国記念の日');
  base.set(ds(year, 2, 23), '天皇誕生日');
  base.set(ds(year, 3, vernalEquinoxDay(year)), '春分の日');
  base.set(ds(year, 4, 29), '昭和の日');
  base.set(ds(year, 5, 3), '憲法記念日');
  base.set(ds(year, 5, 4), 'みどりの日');
  base.set(ds(year, 5, 5), 'こどもの日');
  base.set(ds(year, 7, nthMonday(year, 7, 3)), '海の日');
  base.set(ds(year, 8, 11), '山の日');
  base.set(ds(year, 9, nthMonday(year, 9, 3)), '敬老の日');
  base.set(ds(year, 9, autumnalEquinoxDay(year)), '秋分の日');
  base.set(ds(year, 10, nthMonday(year, 10, 2)), 'スポーツの日');
  base.set(ds(year, 11, 3), '文化の日');
  base.set(ds(year, 11, 23), '勤労感謝の日');

  const result = new Map(base);

  // 国民の休日: 前日と翌日が祝日で、その日自体が祝日でも日曜でもない日
  for (const d of base.keys()) {
    const next = addDays(d, 1);
    const next2 = addDays(d, 2);
    if (base.has(next2) && !base.has(next) && dayOfWeek(next) !== 0) {
      result.set(next, '国民の休日');
    }
  }

  // 振替休日: 祝日が日曜日の場合、その後の最初の「祝日でない日」
  for (const d of [...result.keys()].sort()) {
    if (dayOfWeek(d) !== 0) continue;
    let cand = addDays(d, 1);
    while (result.has(cand)) cand = addDays(cand, 1);
    result.set(cand, '振替休日');
  }

  cache.set(year, result);
  return result;
}

export function getHolidayName(date: DateStr): string | undefined {
  const year = Number(date.slice(0, 4));
  return holidaysOfYear(year).get(date);
}

export function isHoliday(date: DateStr): boolean {
  return getHolidayName(date) !== undefined;
}

/** 土日祝日か */
export function isOffDay(date: DateStr): boolean {
  const w = dayOfWeek(date);
  return w === 0 || w === 6 || isHoliday(date);
}
