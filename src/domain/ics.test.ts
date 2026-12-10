import { describe, expect, it } from 'vitest';
import { escapeText, foldLine, reservationToIcs } from './ics';
import type { Reservation } from './types';

const utf8 = (s: string) => new TextEncoder().encode(s).length;

describe('escapeText', () => {
  it('escapes RFC 5545 special characters', () => {
    expect(escapeText('a;b,c\\d\ne')).toBe('a\\;b\\,c\\\\d\\ne');
  });
});

describe('foldLine', () => {
  it('keeps every physical line within 75 octets without splitting multibyte characters', () => {
    const line = `SUMMARY:${'定例会議（第3四半期の振り返りと来期の計画）'.repeat(4)}`;
    const folded = foldLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(utf8(p)).toBeLessThanOrEqual(75);
    for (const p of parts.slice(1)) expect(p.startsWith(' ')).toBe(true);
    // 折り返しを戻すと元の文字列になる
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });

  it('leaves short lines untouched', () => {
    expect(foldLine('BEGIN:VEVENT')).toBe('BEGIN:VEVENT');
  });
});

describe('reservationToIcs', () => {
  const r: Reservation = {
    id: 'rs_1',
    roomId: 'tk-a',
    date: '2026-12-10',
    start: 600,
    end: 660,
    title: '企画会議; 第2回, 最終確認',
    attendees: 5,
    organizerId: 'u01',
    status: 'confirmed',
    createdAt: '2026-12-01T00:00:00.000Z',
    createdBy: 'u01',
  };
  const ics = reservationToIcs(r, { location: '東京本社 会議室A', organizer: '松本 秀一郎' }, new Date(Date.UTC(2026, 11, 1)));

  it('produces a CRLF-terminated VEVENT with UTC times', () => {
    const start = new Date(2026, 11, 10, 10, 0).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain(`DTSTART:${start}`);
    expect(ics).toContain('STATUS:CONFIRMED');
  });

  it('escapes the title', () => {
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('SUMMARY:企画会議\\; 第2回\\, 最終確認');
  });
});
