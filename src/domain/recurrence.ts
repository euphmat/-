import { isOffDay } from './holidays';
import { addDays, addMonths, parseDateStr } from './time';
import type { DateStr, RecurrenceFreq } from './types';

export const MAX_OCCURRENCES = 50;

/**
 * 繰り返し予約の日付を展開する。
 * - 初回の日付は必ず含む
 * - weekdays: 土日祝を除く毎日
 * - monthly: 毎月同じ日（その日が存在しない月はスキップ）
 */
export function expandRecurrence(
  start: DateStr,
  freq: RecurrenceFreq,
  until: DateStr,
  maxCount: number = MAX_OCCURRENCES,
): DateStr[] {
  const out: DateStr[] = [start];
  if (freq === 'none' || until <= start) return out;

  if (freq === 'weekdays') {
    let d = addDays(start, 1);
    while (d <= until && out.length < maxCount) {
      if (!isOffDay(d)) out.push(d);
      d = addDays(d, 1);
    }
    return out;
  }

  if (freq === 'weekly' || freq === 'biweekly') {
    const step = freq === 'weekly' ? 7 : 14;
    let d = addDays(start, step);
    while (d <= until && out.length < maxCount) {
      out.push(d);
      d = addDays(d, step);
    }
    return out;
  }

  // monthly
  const day = parseDateStr(start).getDate();
  for (let i = 1; out.length < maxCount; i++) {
    const d = addMonths(start, i);
    if (d > until) break;
    if (parseDateStr(d).getDate() !== day) continue; // 31日がない月など
    out.push(d);
  }
  return out;
}

/** 繰り返しの既定の終了日（開始日からの目安） */
export function defaultUntil(start: DateStr, freq: RecurrenceFreq): DateStr {
  switch (freq) {
    case 'weekdays':
      return addDays(start, 13);
    case 'weekly':
      return addMonths(start, 2);
    case 'biweekly':
      return addMonths(start, 3);
    case 'monthly':
      return addMonths(start, 6);
    default:
      return start;
  }
}
