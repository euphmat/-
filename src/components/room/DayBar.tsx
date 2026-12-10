import { minutesToTime, nowMinutes, toDateStr } from '../../domain/time';
import type { DateStr } from '../../domain/types';
import { useAppStore } from '../../store/store';

/** 1日の予約状況を1本のバーで表示（検索結果などの補助表示） */
export function DayBar({ roomId, date, window, conflict }: { roomId: string; date: DateStr; window?: { start: number; end: number }; conflict?: boolean }) {
  const settings = useAppStore((s) => s.settings);
  const index = useAppStore((s) => s.index);
  const open = settings.openTime;
  const close = settings.closeTime;
  const span = close - open;
  const pct = (m: number) => `${((Math.min(close, Math.max(open, m)) - open) / span) * 100}%`;
  const width = (a: number, b: number) => `${((Math.min(close, b) - Math.max(open, a)) / span) * 100}%`;
  const reservations = index.roomReservations(roomId, date).filter((r) => r.status === 'confirmed' || r.status === 'pending');
  const blocks = index.roomBlocks(roomId, date);
  const now = new Date();
  const today = toDateStr(now);
  const ticks: number[] = [];
  for (let h = Math.ceil(open / 60); h * 60 <= close; h += 3) ticks.push(h * 60);

  return (
    <div className="daybar" aria-hidden="true">
      <div className="daybar-track">
        {date === today && <div className="daybar-past" style={{ width: pct(nowMinutes(now)) }} />}
        {reservations.map((r) => (
          <div key={r.id} className={`daybar-seg ${r.status === 'pending' ? 'pending' : ''}`} style={{ left: pct(r.start), width: width(r.start, r.end) }} />
        ))}
        {blocks.map((b) => (
          <div key={b.id} className="daybar-seg block" style={{ left: pct(b.start), width: width(b.start, b.end) }} />
        ))}
        {window && <div className={`daybar-window ${conflict ? 'conflict' : ''}`} style={{ left: pct(window.start), width: width(window.start, window.end) }} />}
      </div>
      <div className="daybar-ticks">
        {ticks.map((t) => (
          <span key={t} style={{ left: pct(t) }}>
            {minutesToTime(t)}
          </span>
        ))}
      </div>
    </div>
  );
}
