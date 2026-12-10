import { describe, expect, it } from 'vitest';
import { expandRecurrence } from './recurrence';

describe('expandRecurrence', () => {
  it('returns only the first date when not repeating', () => {
    expect(expandRecurrence('2026-12-10', 'none', '2027-01-31')).toEqual(['2026-12-10']);
  });

  it('expands weekly and biweekly', () => {
    expect(expandRecurrence('2026-12-07', 'weekly', '2026-12-28')).toEqual(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(expandRecurrence('2026-12-07', 'biweekly', '2027-01-10')).toEqual(['2026-12-07', '2026-12-21', '2027-01-04']);
  });

  it('skips weekends and holidays for weekday recurrence', () => {
    expect(expandRecurrence('2026-12-31', 'weekdays', '2027-01-12')).toEqual([
      '2026-12-31',
      '2027-01-04',
      '2027-01-05',
      '2027-01-06',
      '2027-01-07',
      '2027-01-08',
      // 2027-01-11 は成人の日
      '2027-01-12',
    ]);
  });

  it('skips months that lack the day for monthly recurrence', () => {
    expect(expandRecurrence('2026-10-31', 'monthly', '2027-03-31')).toEqual(['2026-10-31', '2026-12-31', '2027-01-31', '2027-03-31']);
  });

  it('caps the number of occurrences', () => {
    expect(expandRecurrence('2026-01-05', 'weekly', '2030-01-01', 10)).toHaveLength(10);
  });
});
