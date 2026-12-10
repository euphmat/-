import { describe, expect, it } from 'vitest';
import { comparisonEnd, departmentStats, hourlyHeatmap, monthRange, periodStats, roomStats, typeBreakdown } from './stats';
import { res, roomA, roomB, settings } from './test-fixtures';
import type { Department, User } from './types';

// 2026-12-07 (月) 〜 2026-12-11 (金): 営業日 5日
const list = [
  res({ roomId: 'a', date: '2026-12-07', start: 540, end: 810, attendees: 4 }), // 4.5h（コアタイム内）
  res({ roomId: 'a', date: '2026-12-08', start: 1020, end: 1140, attendees: 2 }), // 17:00-19:00 → コア内 1h
  res({ roomId: 'b', date: '2026-12-08', start: 600, end: 660, status: 'cancelled' }),
  res({ roomId: 'b', date: '2026-12-09', start: 600, end: 660, status: 'pending', organizerId: 'u2' }),
  res({ roomId: 'b', date: '2026-12-12', start: 600, end: 720 }), // 土曜（稼働率の分子には含めない）
];

describe('periodStats', () => {
  const s = periodStats(list, [roomA, roomB], '2026-12-07', '2026-12-13', settings);
  it('counts reservations and cancellations', () => {
    expect(s.reservations).toBe(4);
    expect(s.cancelled).toBe(1);
    expect(s.cancelRate).toBeCloseTo(1 / 5);
    expect(s.businessDays).toBe(5);
  });
  it('computes utilization against core hours on business days', () => {
    // (270 + 60) / (2室 × 5日 × 540分)
    expect(s.utilization).toBeCloseTo(330 / 5400);
    // 利用時間合計 270 + 120 + 120 = 510 分 / (2 × 5) / 60
    expect(s.avgHoursPerRoomDay).toBeCloseTo(510 / 10 / 60);
  });
});

describe('roomStats / typeBreakdown / departmentStats', () => {
  it('aggregates per room', () => {
    const rs = roomStats(list, [roomA, roomB], '2026-12-07', '2026-12-11', settings);
    const a = rs.find((r) => r.room.id === 'a')!;
    expect(a.reservations).toBe(2);
    expect(a.avgAttendees).toBe(3);
    expect(a.seatRate).toBeCloseTo(3 / 8);
    expect(a.utilization).toBeCloseTo(330 / (5 * 540));
  });

  it('breaks down by room type', () => {
    const t = typeBreakdown(list, [roomA, { ...roomB, type: 'booth' }], '2026-12-07', '2026-12-13');
    expect(t.find((x) => x.type === 'meeting')!.reservations).toBe(2);
    expect(t.find((x) => x.type === 'booth')!.reservations).toBe(2);
  });

  it('aggregates by department of the organizer', () => {
    const departments: Department[] = [{ id: 'd1', name: '総務部' }, { id: 'd2', name: '営業部' }];
    const users = [
      { id: 'u1', departmentId: 'd1' },
      { id: 'u2', departmentId: 'd2' },
    ] as User[];
    const ds = departmentStats(list, [roomA, roomB], users, departments, '2026-12-07', '2026-12-13');
    expect(ds[0].department.id).toBe('d1');
    expect(ds[0].share).toBe(1);
    expect(ds.find((d) => d.department.id === 'd2')!.reservations).toBe(1);
  });
});

describe('hourlyHeatmap', () => {
  it('computes utilization per weekday and hour', () => {
    const h = hourlyHeatmap(list, [roomA, roomB], '2026-12-07', '2026-12-11', settings);
    const mon = h.weekdays.indexOf(1);
    const nine = h.hours.indexOf(9);
    expect(h.values[mon][nine]).toBeCloseTo(60 / 120); // 2室のうち1室が利用
    expect(h.hourly[nine]).toBeCloseTo(60 / (5 * 2 * 60));
  });
});

describe('monthRange', () => {
  it('cuts the current month at today', () => {
    expect(monthRange('2026-12', '2026-12-10')).toEqual({ from: '2026-12-01', to: '2026-12-10', partial: true });
    expect(monthRange('2026-11', '2026-12-10')).toEqual({ from: '2026-11-01', to: '2026-11-30', partial: false });
  });
});

describe('comparisonEnd（集計中の月と比べる前月の期間）', () => {
  it('前月も同じ営業日数が経過した日までを比較対象にする', () => {
    // 2026/12/1(火)〜12/10(木) は 8 営業日。11 月は 11/3(火) が文化の日のため、8 営業日目は 11/12(木)
    expect(comparisonEnd('2026-12-01', '2026-12-10', '2026-11-01', '2026-11-30')).toBe('2026-11-12');
  });

  it('前月の営業日が足りなければ月末まで', () => {
    expect(comparisonEnd('2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30')).toBe('2026-11-30');
  });

  it('営業日がまだない場合は同じ日数で比べる', () => {
    // 2026/11/1 は日曜日
    expect(comparisonEnd('2026-11-01', '2026-11-01', '2026-10-01', '2026-10-31')).toBe('2026-10-01');
  });
});
