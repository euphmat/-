import { describe, expect, it } from 'vitest';
import { DayIndex, findConflicts, freeRanges, mergeRanges, pickRange, roomStateAt, suggestRooms, suggestTimes } from './availability';
import { block, res, roomA, roomB, roomC, roomOther, settings } from './test-fixtures';

const D = '2026-12-10';

describe('conflict detection', () => {
  const list = [
    res({ roomId: 'a', date: D, start: 600, end: 660 }),
    res({ roomId: 'a', date: D, start: 720, end: 780, status: 'pending' }),
    res({ roomId: 'a', date: D, start: 800, end: 900, status: 'cancelled' }),
    res({ roomId: 'a', date: D, start: 900, end: 960, status: 'rejected' }),
    res({ roomId: 'b', date: D, start: 600, end: 660 }),
  ];
  const blocks = [block({ roomId: 'a', date: D, start: 1080, end: 1260 })];

  it('finds overlapping confirmed and pending reservations only', () => {
    expect(findConflicts({ roomId: 'a', date: D, start: 630, end: 750 }, list, blocks)).toHaveLength(2);
    expect(findConflicts({ roomId: 'a', date: D, start: 660, end: 720 }, list, blocks)).toHaveLength(0);
    expect(findConflicts({ roomId: 'a', date: D, start: 800, end: 960 }, list, blocks)).toHaveLength(0);
  });

  it('treats maintenance blocks as conflicts', () => {
    const c = findConflicts({ roomId: 'a', date: D, start: 1050, end: 1110 }, list, blocks);
    expect(c).toHaveLength(1);
    expect(c[0].kind).toBe('block');
  });

  it('excludes the reservation being edited', () => {
    const own = list[0];
    expect(findConflicts({ roomId: 'a', date: D, start: 600, end: 690, excludeId: own.id }, list, blocks)).toHaveLength(0);
  });

  it('computes busy and free ranges', () => {
    const idx = new DayIndex(list, blocks);
    expect(idx.busyRanges('a', D)).toEqual([
      { start: 600, end: 660 },
      { start: 720, end: 780 },
      { start: 1080, end: 1260 },
    ]);
    expect(freeRanges(idx.busyRanges('a', D), 480, 1260, 30)).toEqual([
      { start: 480, end: 600 },
      { start: 660, end: 720 },
      { start: 780, end: 1080 },
    ]);
  });

  it('merges overlapping ranges', () => {
    expect(mergeRanges([{ start: 5, end: 10 }, { start: 0, end: 6 }, { start: 10, end: 12 }])).toEqual([{ start: 0, end: 12 }]);
  });
});

describe('suggestions', () => {
  it('suggests nearby free times with the same duration', () => {
    const busy = [{ start: 600, end: 720 }];
    const s = suggestTimes({ busy, desiredStart: 630, duration: 60, settings });
    expect(s.length).toBeGreaterThan(0);
    for (const t of s) {
      expect(t.end - t.start).toBe(60);
      expect(t.start >= 720 || t.end <= 600).toBe(true);
    }
    expect(s.map((t) => t.start)).toContain(720);
    expect(s.map((t) => t.start)).toContain(540);
  });

  it('respects the earliest start (e.g. current time)', () => {
    const s = suggestTimes({ busy: [], desiredStart: 600, duration: 60, settings, earliest: 900 });
    expect(s.every((t) => t.start >= 900)).toBe(true);
  });

  it('suggests alternative rooms in the same site that fit the attendees', () => {
    const idx = new DayIndex([res({ roomId: 'b', date: D, start: 600, end: 660 })]);
    const rooms = suggestRooms({ index: idx, rooms: [roomA, roomB, roomC, roomOther], baseRoom: roomA, date: D, start: 600, end: 660, attendees: 5 });
    expect(rooms.map((r) => r.id)).toEqual(['c']);
  });
});

describe('roomStateAt', () => {
  const idx = new DayIndex(
    [res({ roomId: 'a', date: D, start: 600, end: 660 }), res({ roomId: 'a', date: D, start: 700, end: 760 })],
    [block({ roomId: 'b', date: D, start: 600, end: 700 })],
  );
  it('reports busy, free with next and blocked', () => {
    expect(roomStateAt(roomA, idx, D, 610).state).toBe('busy');
    const free = roomStateAt(roomA, idx, D, 665);
    expect(free.state).toBe('free');
    expect(free.state === 'free' && free.next?.start).toBe(700);
    expect(roomStateAt(roomB, idx, D, 650).state).toBe('blocked');
    expect(roomStateAt({ ...roomA, status: 'suspended' }, idx, D, 650).state).toBe('suspended');
  });
});

describe('pickRange (timeline click / drag)', () => {
  // settings: 8:00〜21:00・15分刻み・既定60分
  const busy = [
    { start: 10 * 60, end: 11 * 60 },
    { start: 13 * 60, end: 14 * 60 },
  ];

  it('creates the default duration on a simple click', () => {
    expect(pickRange({ busy, anchor: 11 * 60 + 20, current: 11 * 60 + 20, moved: false, earliest: 8 * 60, settings })).toEqual({
      ok: true,
      start: 11 * 60 + 15,
      end: 12 * 60 + 15,
    });
  });

  it('shifts earlier when the default duration does not fit before the next reservation', () => {
    expect(pickRange({ busy, anchor: 12 * 60 + 40, current: 12 * 60 + 40, moved: false, earliest: 8 * 60, settings })).toEqual({
      ok: true,
      start: 12 * 60,
      end: 13 * 60,
    });
  });

  it('clamps a drag to the free segment that contains the anchor', () => {
    expect(pickRange({ busy, anchor: 11 * 60 + 5, current: 15 * 60, moved: true, earliest: 8 * 60, settings })).toEqual({
      ok: true,
      start: 11 * 60,
      end: 13 * 60,
    });
    // 上方向へのドラッグも同様
    expect(pickRange({ busy, anchor: 12 * 60 + 50, current: 9 * 60, moved: true, earliest: 8 * 60, settings })).toEqual({
      ok: true,
      start: 11 * 60,
      end: 13 * 60,
    });
  });

  it('rejects busy slots, past times and too-short gaps', () => {
    expect(pickRange({ busy, anchor: 10 * 60 + 30, current: 10 * 60 + 30, moved: false, earliest: 8 * 60, settings })).toEqual({ ok: false, reason: 'busy' });
    expect(pickRange({ busy, anchor: 9 * 60, current: 9 * 60, moved: false, earliest: 9 * 60 + 40, settings })).toEqual({ ok: false, reason: 'past' });
    expect(pickRange({ busy, anchor: 9 * 60, current: 9 * 60, moved: false, earliest: Infinity, settings })).toEqual({ ok: false, reason: 'past' });
    const tight = [
      { start: 9 * 60, end: 9 * 60 + 50 },
      { start: 10 * 60, end: 11 * 60 },
    ];
    expect(pickRange({ busy: tight, anchor: 9 * 60 + 55, current: 9 * 60 + 55, moved: false, earliest: 8 * 60, settings })).toEqual({ ok: false, reason: 'short' });
  });

  it('allows booking the current slot but not earlier ones', () => {
    // 現在 10:37 → 10:30 開始は可、10:15 開始は不可
    const earliest = 10 * 60 + 30;
    expect(pickRange({ busy: [], anchor: 10 * 60 + 33, current: 10 * 60 + 33, moved: false, earliest, settings })).toEqual({
      ok: true,
      start: 10 * 60 + 30,
      end: 11 * 60 + 30,
    });
    expect(pickRange({ busy: [], anchor: 10 * 60 + 20, current: 10 * 60 + 20, moved: false, earliest, settings })).toEqual({ ok: false, reason: 'past' });
  });
});
