import { parseDateStr, pad2 } from './time';
import type { Reservation } from './types';

function toUtcStamp(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`
  );
}

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function utf8Length(ch: string): number {
  const cp = ch.codePointAt(0) ?? 0;
  return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
}

/**
 * RFC 5545 の行の折り返し。1 行を 75 オクテット以内に収め、続きの行は空白 1 文字で始める。
 * 日本語（UTF-8 で 3 バイト）を途中で分断しないよう、文字単位で数える。
 */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const len = utf8Length(ch);
    if (bytes + len > 75) {
      out.push(current);
      current = ' ';
      bytes = 1;
    }
    current += ch;
    bytes += len;
  }
  out.push(current);
  return out.join('\r\n');
}

function at(date: string, minutes: number): Date {
  const d = parseDateStr(date);
  d.setMinutes(minutes);
  return d;
}

/** 予約を iCalendar（.ics）形式に変換 */
export function reservationToIcs(
  r: Reservation,
  info: { location: string; organizer: string; description?: string },
  now: Date = new Date(),
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//meeting-room-reservation//JA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${r.id}@meeting-room-reservation`,
    `DTSTAMP:${toUtcStamp(now)}`,
    `DTSTART:${toUtcStamp(at(r.date, r.start))}`,
    `DTEND:${toUtcStamp(at(r.date, r.end))}`,
    `SUMMARY:${escapeText(r.title)}`,
    `LOCATION:${escapeText(info.location)}`,
    `DESCRIPTION:${escapeText([`予約者: ${info.organizer}`, info.description ?? ''].filter(Boolean).join('\n'))}`,
    `STATUS:${r.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
