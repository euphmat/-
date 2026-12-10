import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  diffDays,
  eachDay,
  formatDate,
  formatDateLong,
  formatDuration,
  formatRange,
  greeting,
  isDateStr,
  minutesToTime,
  monthEnd,
  overlaps,
  startOfWeek,
  timeToMinutes,
} from './time';

describe('time utils', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('adds months and clamps to the end of month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 2)).toBe('2027-02-15');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
  });

  it('computes day differences', () => {
    expect(diffDays('2026-12-10', '2026-12-25')).toBe(15);
    expect(diffDays('2026-12-25', '2026-12-10')).toBe(-15);
    expect(diffDays('2026-03-01', '2026-04-01')).toBe(31);
  });

  it('validates date strings', () => {
    expect(isDateStr('2026-02-28')).toBe(true);
    expect(isDateStr('2026-02-30')).toBe(false);
    expect(isDateStr('2026-2-3')).toBe(false);
    expect(isDateStr(undefined)).toBe(false);
  });

  it('formats dates in Japanese', () => {
    expect(formatDate('2025-10-15')).toBe('2025/10/15 (水)');
    expect(formatDateLong('2025-10-15')).toBe('2025年10月15日（水）');
  });

  it('converts minutes and times', () => {
    expect(minutesToTime(570)).toBe('9:30');
    expect(timeToMinutes('14:15')).toBe(855);
    expect(Number.isNaN(timeToMinutes('abc'))).toBe(true);
    expect(formatRange(540, 600)).toBe('9:00〜10:00');
    expect(formatDuration(90)).toBe('1時間30分');
    expect(formatDuration(45)).toBe('45分');
  });

  it('detects half-open overlaps', () => {
    expect(overlaps(540, 600, 600, 660)).toBe(false);
    expect(overlaps(540, 601, 600, 660)).toBe(true);
    expect(overlaps(600, 660, 540, 720)).toBe(true);
  });

  it('finds the Monday of the week', () => {
    expect(startOfWeek('2026-12-10')).toBe('2026-12-07'); // 木 → 月
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07'); // 日 → 前の月曜
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07');
  });

  it('enumerates days and month ends', () => {
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(monthEnd('2028-02')).toBe('2028-02-29');
  });

  it('chooses a greeting by hour', () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toBe('おはようございます');
    expect(greeting(new Date(2026, 0, 1, 13))).toBe('こんにちは');
    expect(greeting(new Date(2026, 0, 1, 19))).toBe('こんばんは');
  });
});
