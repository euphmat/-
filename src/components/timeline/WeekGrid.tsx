import { getHolidayName } from '../../domain/holidays';
import { addDays, dayOfWeek, parseDateStr, startOfWeek, toDateStr, WEEKDAYS_JA } from '../../domain/time';
import type { DateStr, Room } from '../../domain/types';
import { useAppStore } from '../../store/store';

/** 会議室 × 7日間の予約状況（稼働率のバーと件数） */
export function WeekGrid({ rooms, date, onPickDay }: { rooms: Room[]; date: DateStr; onPickDay: (d: DateStr, roomId?: string) => void }) {
  const index = useAppStore((s) => s.index);
  const settings = useAppStore((s) => s.settings);
  const start = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const today = toDateStr(new Date());
  const core = settings.coreEnd - settings.coreStart;

  return (
    <div className="tl">
      <div className="tl-scroll">
        <table className="week-grid">
          <thead>
            <tr>
              <th className="wg-room">会議室</th>
              {days.map((d) => {
                const w = dayOfWeek(d);
                const holiday = getHolidayName(d);
                return (
                  <th key={d} className={`${w === 0 || holiday ? 'sun' : w === 6 ? 'sat' : ''} ${d === today ? 'is-today' : ''}`}>
                    <button type="button" className="wg-day-btn" onClick={() => onPickDay(d)}>
                      {parseDateStr(d).getMonth() + 1}/{parseDateStr(d).getDate()}（{WEEKDAYS_JA[w]}）
                      {holiday && <span className="wg-holiday">{holiday}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <tr key={room.id}>
                <th className="wg-room" scope="row">
                  {room.name}
                  <span className="muted text-xs"> {room.capacity}名</span>
                </th>
                {days.map((d) => {
                  const list = index.roomReservations(room.id, d).filter((r) => r.status === 'confirmed' || r.status === 'pending');
                  const used = list.reduce((s, r) => s + Math.max(0, Math.min(r.end, settings.coreEnd) - Math.max(r.start, settings.coreStart)), 0);
                  const blocked = index.roomBlocks(room.id, d).length > 0;
                  const pct = Math.round((used / core) * 100);
                  return (
                    <td key={d} className={d < today ? 'past' : ''}>
                      <button
                        type="button"
                        className="wg-cell"
                        onClick={() => onPickDay(d, room.id)}
                        aria-label={`${room.name} ${d} 予約${list.length}件 稼働率${pct}%`}
                      >
                        <span className="wg-bar">
                          <span style={{ width: `${Math.min(100, pct)}%`, background: pct >= 80 ? 'var(--c-danger-600)' : pct >= 50 ? 'var(--c-brand-500)' : 'var(--c-brand-300)' }} />
                        </span>
                        <span className="wg-meta">
                          {list.length ? `${list.length}件` : '空き'}
                          {blocked && <span className="wg-blocked">停止</span>}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
