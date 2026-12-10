import { describe, expect, it } from 'vitest';
import { DayIndex } from './availability';
import { block, res, roomA, settings } from './test-fixtures';
import { isEditable, validateReservation, type ReservationInput, type ValidationContext } from './validation';

// 2026-12-10 (木) 10:07
const now = new Date(2026, 11, 10, 10, 7);
const base: ReservationInput = { roomId: 'a', date: '2026-12-11', start: 600, end: 660, title: '定例会議', attendees: 4, organizerId: 'u1' };

function ctx(over: Partial<ValidationContext> = {}): ValidationContext {
  return { room: roomA, settings, index: new DayIndex([]), now, isAdmin: false, ...over };
}

describe('validateReservation', () => {
  it('accepts a valid reservation', () => {
    const r = validateReservation(base, ctx());
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual({});
  });

  it('requires a title and limits its length', () => {
    expect(validateReservation({ ...base, title: '  ' }, ctx()).errors.title).toBeDefined();
    expect(validateReservation({ ...base, title: 'あ'.repeat(61) }, ctx()).errors.title).toBeDefined();
  });

  it('rejects past dates and past times today', () => {
    expect(validateReservation({ ...base, date: '2026-12-09' }, ctx()).errors.date).toBe('過去の日付は予約できません');
    expect(validateReservation({ ...base, date: '2026-12-10', start: 540, end: 600 }, ctx()).errors.time).toBe('過去の時刻は予約できません');
    // 現在の枠（10:00〜）は予約できる
    expect(validateReservation({ ...base, date: '2026-12-10', start: 600, end: 660 }, ctx()).ok).toBe(true);
  });

  it('checks time order, business hours and slot size', () => {
    expect(validateReservation({ ...base, start: 660, end: 600 }, ctx()).errors.time).toContain('終了時刻');
    expect(validateReservation({ ...base, start: 420, end: 480 }, ctx()).errors.time).toContain('8:00〜21:00');
    expect(validateReservation({ ...base, start: 605, end: 660 }, ctx()).errors.time).toContain('15分単位');
  });

  it('limits duration and advance days for general users but not admins', () => {
    const long = { ...base, start: 480, end: 1260 };
    expect(validateReservation(long, ctx()).errors.time).toContain('最大8時間');
    expect(validateReservation(long, ctx({ isAdmin: true })).ok).toBe(true);
    const far = { ...base, date: '2027-04-01' };
    expect(validateReservation(far, ctx()).errors.date).toContain('90日先');
    expect(validateReservation(far, ctx({ isAdmin: true })).ok).toBe(true);
  });

  it('honours the weekend/holiday setting', () => {
    const sat = { ...base, date: '2026-12-12' };
    expect(validateReservation(sat, ctx()).ok).toBe(true);
    const strict = { ...settings, allowWeekendHoliday: false };
    expect(validateReservation(sat, ctx({ settings: strict })).errors.date).toContain('土日・祝日');
    expect(validateReservation(sat, ctx({ settings: strict, isAdmin: true })).ok).toBe(true);
  });

  it('checks capacity', () => {
    expect(validateReservation({ ...base, attendees: 9 }, ctx()).errors.attendees).toBe('定員（8名）を超えています');
    expect(validateReservation({ ...base, attendees: 0 }, ctx()).errors.attendees).toBeDefined();
  });

  it('detects conflicts and blocks, ignoring the reservation being edited', () => {
    const existing = res({ roomId: 'a', date: '2026-12-11', start: 630, end: 690 });
    const index = new DayIndex([existing], [block({ roomId: 'a', date: '2026-12-11', start: 900, end: 960 })]);
    const r = validateReservation(base, ctx({ index }));
    expect(r.ok).toBe(false);
    expect(r.conflicts).toHaveLength(1);
    expect(r.errors.time).toBe('この時間帯は既に予約が入っています');
    expect(validateReservation({ ...base, start: 930, end: 990 }, ctx({ index })).errors.time).toContain('利用停止');
    expect(validateReservation({ ...base, start: 630, end: 720 }, ctx({ index, editing: existing })).ok).toBe(true);
  });

  it('rejects suspended rooms', () => {
    expect(validateReservation(base, ctx({ room: { ...roomA, status: 'suspended' } })).errors.room).toBeDefined();
  });

  it('warns when the organizer is double booked', () => {
    const other = res({ roomId: 'z', date: '2026-12-11', start: 600, end: 630, title: '別会議' });
    const r = validateReservation(base, ctx({ organizerReservations: [other] }));
    expect(r.ok).toBe(true);
    expect(r.warnings[0]).toContain('別会議');
  });

  it('lets an ongoing reservation keep its start time when edited', () => {
    const ongoing = res({ roomId: 'a', date: '2026-12-10', start: 540, end: 660 });
    const index = new DayIndex([ongoing]);
    const r = validateReservation({ ...base, date: '2026-12-10', start: 540, end: 690 }, ctx({ index, editing: ongoing }));
    expect(r.ok).toBe(true);
    expect(isEditable(ongoing, now)).toBe(true);
    expect(isEditable(res({ roomId: 'a', date: '2026-12-10', start: 480, end: 540 }), now)).toBe(false);
  });
});
