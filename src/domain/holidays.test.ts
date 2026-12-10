import { describe, expect, it } from 'vitest';
import { getHolidayName, holidaysOfYear, isOffDay } from './holidays';

describe('Japanese holidays', () => {
  it('matches the official 2026 calendar', () => {
    const expected: Record<string, string> = {
      '2026-01-01': '元日',
      '2026-01-12': '成人の日',
      '2026-02-11': '建国記念の日',
      '2026-02-23': '天皇誕生日',
      '2026-03-20': '春分の日',
      '2026-04-29': '昭和の日',
      '2026-05-03': '憲法記念日',
      '2026-05-04': 'みどりの日',
      '2026-05-05': 'こどもの日',
      '2026-05-06': '振替休日',
      '2026-07-20': '海の日',
      '2026-08-11': '山の日',
      '2026-09-21': '敬老の日',
      '2026-09-22': '国民の休日',
      '2026-09-23': '秋分の日',
      '2026-10-12': 'スポーツの日',
      '2026-11-03': '文化の日',
      '2026-11-23': '勤労感謝の日',
    };
    const actual = Object.fromEntries(holidaysOfYear(2026));
    expect(actual).toEqual(expected);
  });

  it('handles substitute holidays in 2025 and 2027', () => {
    expect(getHolidayName('2025-11-24')).toBe('振替休日'); // 勤労感謝の日が日曜
    expect(getHolidayName('2025-02-24')).toBe('振替休日'); // 天皇誕生日が日曜
    expect(getHolidayName('2027-03-21')).toBe('春分の日');
    expect(getHolidayName('2027-03-22')).toBe('振替休日');
    expect(holidaysOfYear(2025).size).toBe(19);
  });

  it('treats weekends and holidays as off days', () => {
    expect(isOffDay('2026-12-12')).toBe(true); // 土
    expect(isOffDay('2026-12-13')).toBe(true); // 日
    expect(isOffDay('2026-12-10')).toBe(false); // 木
    expect(isOffDay('2026-11-23')).toBe(true); // 祝
  });
});
