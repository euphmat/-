import { describe, expect, it } from 'vitest';
import { isBlocking } from '../domain/availability';
import { monthlyTrend } from '../domain/stats';
import { addMonthStr, monthOf, overlaps } from '../domain/time';
import { DEFAULT_USER_ID, DEMO_GENERAL_USER_ID } from './masters';
import { generateDemoData } from './seed';

const now = new Date(2026, 11, 10, 10, 30); // 2026-12-10 (木) 10:30

describe('generateDemoData', () => {
  const data = generateDemoData(now);

  it('is deterministic for the same day', () => {
    const again = generateDemoData(now);
    expect(again.reservations.length).toBe(data.reservations.length);
    expect(again.reservations[100]).toEqual(data.reservations[100]);
  });

  it('never double-books a room and stays within business hours', () => {
    const byKey = new Map<string, typeof data.reservations>();
    for (const r of data.reservations) {
      expect(r.start).toBeGreaterThanOrEqual(data.settings.openTime);
      expect(r.end).toBeLessThanOrEqual(data.settings.closeTime);
      expect(r.end).toBeGreaterThan(r.start);
      if (!isBlocking(r)) continue;
      const key = `${r.roomId}|${r.date}`;
      const list = byKey.get(key) ?? [];
      for (const o of list) expect(overlaps(r.start, r.end, o.start, o.end)).toBe(false);
      list.push(r);
      byKey.set(key, list);
    }
  });

  it('does not book rooms during maintenance blocks', () => {
    for (const b of data.blocks) {
      const hit = data.reservations.filter(
        (r) => isBlocking(r) && r.roomId === b.roomId && r.date === b.date && overlaps(r.start, r.end, b.start, b.end),
      );
      expect(hit).toEqual([]);
    }
  });

  it('references only existing rooms and users', () => {
    const rooms = new Set(data.rooms.map((r) => r.id));
    const users = new Set(data.users.map((u) => u.id));
    for (const r of data.reservations) {
      expect(rooms.has(r.roomId)).toBe(true);
      expect(users.has(r.organizerId)).toBe(true);
    }
  });

  it('uses consistent timestamps (registered before use, never in the future)', () => {
    const nowMs = now.getTime();
    for (const r of data.reservations) {
      const created = Date.parse(r.createdAt);
      const [y, m, d] = r.date.split('-').map(Number);
      const startMs = new Date(y, m - 1, d, Math.floor(r.start / 60), r.start % 60).getTime();
      expect(created).toBeLessThanOrEqual(nowMs);
      expect(created).toBeLessThan(startMs);
      for (const t of [r.cancelledAt, r.decidedAt]) {
        if (!t) continue;
        expect(Date.parse(t)).toBeGreaterThanOrEqual(created);
        expect(Date.parse(t)).toBeLessThanOrEqual(nowMs);
      }
    }
    for (const l of data.logs) expect(Date.parse(l.at)).toBeLessThanOrEqual(nowMs);
    // 先の予約の登録・キャンセル日時が「今」に偏らない（直近 2 週間程度に分散している）
    const future = data.reservations.filter((r) => r.date > '2026-12-31');
    const created = future.map((r) => Date.parse(r.createdAt));
    expect(Math.max(...created) - Math.min(...created)).toBeGreaterThan(7 * 86400_000);
    const cancelled = future.filter((r) => r.cancelledAt).map((r) => Date.parse(r.cancelledAt!));
    expect(cancelled.filter((t) => nowMs - t < 10 * 60_000).length).toBeLessThan(cancelled.length / 4);
  });

  it('includes pending approvals and showcase reservations for the demo users', () => {
    const pending = data.reservations.filter((r) => r.status === 'pending');
    expect(pending.length).toBeGreaterThanOrEqual(3);
    expect(pending.length).toBeLessThanOrEqual(20);
    expect(data.reservations.some((r) => r.organizerId === DEFAULT_USER_ID && r.seriesId)).toBe(true);
    expect(data.reservations.some((r) => r.organizerId === DEMO_GENERAL_USER_ID && r.status === 'rejected')).toBe(true);
  });

  it('produces a realistic, rising utilization trend', () => {
    const trend = monthlyTrend(data.reservations, data.rooms, monthOf('2026-11-30'), 6, data.settings, '2026-12-10');
    const values = trend.map((t) => Math.round(t.utilization * 100));
    // 例: 50% 前後 → 70% 前後
    expect(values[0]).toBeGreaterThan(35);
    expect(values[5]).toBeLessThan(90);
    expect(values[5]).toBeGreaterThan(values[0]);
    const cancel = trend.map((t) => Math.round(t.cancelRate * 100));
    for (const c of cancel) expect(c).toBeLessThan(15);
    console.info('utilization by month', trend.map((t) => `${t.month}:${Math.round(t.utilization * 100)}% n=${t.reservations}`).join(' '));
    console.info('total reservations', data.reservations.length, 'json size', JSON.stringify(data).length);
    expect(addMonthStr('2026-11', 1)).toBe('2026-12');
  });
});
