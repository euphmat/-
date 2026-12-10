import { getHolidayName } from '../../domain/holidays';
import { addDays, dayOfWeek, monthOf, parseDateStr, startOfWeek, toDateStr, WEEKDAYS_JA } from '../../domain/time';
import type { DateStr, Room } from '../../domain/types';
import { useAppStore } from '../../store/store';

/** 月間の稼働率ヒートマップ（拠点の全会議室の平均） */
export function MonthHeat({ rooms, date, onPickDay }: { rooms: Room[]; date: DateStr; onPickDay: (d: DateStr) => void }) {
  const index = useAppStore((s) => s.index);
  const settings = useAppStore((s) => s.settings);
  const month = monthOf(date);
  const gridStart = startOfWeek(`${month}-01`);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weeks = days[35] && monthOf(days[35]) === month ? 6 : 5;
  const today = toDateStr(new Date());
  const core = settings.coreEnd - settings.coreStart;
  const roomIds = new Set(rooms.map((r) => r.id));

  const util = (d: DateStr) => {
    if (!rooms.length) return { pct: 0, count: 0 };
    let used = 0;
    let count = 0;
    for (const r of index.reservationsOn(d)) {
      if (!roomIds.has(r.roomId) || (r.status !== 'confirmed' && r.status !== 'pending')) continue;
      count++;
      used += Math.max(0, Math.min(r.end, settings.coreEnd) - Math.max(r.start, settings.coreStart));
    }
    return { pct: Math.round((used / (core * rooms.length)) * 100), count };
  };

  return (
    <div>
      <div className="mh-grid" role="grid" aria-label="月間の稼働率">
        {[1, 2, 3, 4, 5, 6, 0].map((w) => (
          <div key={w} className={`mh-wd ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}`} role="columnheader">
            {WEEKDAYS_JA[w]}
          </div>
        ))}
        {days.slice(0, weeks * 7).map((d) => {
          const { pct, count } = util(d);
          const w = dayOfWeek(d);
          const holiday = getHolidayName(d);
          const outside = monthOf(d) !== month;
          const level = pct >= 75 ? 4 : pct >= 55 ? 3 : pct >= 35 ? 2 : pct > 0 ? 1 : 0;
          return (
            <button
              type="button"
              key={d}
              className={`mh-day lv${level} ${outside ? 'outside' : ''} ${d === today ? 'is-today' : ''} ${d === date ? 'is-selected' : ''}`}
              onClick={() => onPickDay(d)}
              aria-label={`${d} 稼働率${pct}% 予約${count}件${holiday ? ` ${holiday}` : ''}`}
            >
              <span className={`mh-num ${w === 0 || holiday ? 'sun' : w === 6 ? 'sat' : ''}`}>{parseDateStr(d).getDate()}</span>
              {holiday && <span className="mh-holiday">{holiday}</span>}
              {count > 0 && (
                <span className="mh-val">
                  <strong>{pct}%</strong>
                  <span>{count}件</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="legend" style={{ marginTop: 10, justifyContent: 'flex-end' }}>
        <span>稼働率</span>
        {['〜35%', '35〜55%', '55〜75%', '75%〜'].map((l, i) => (
          <span className="legend-item" key={l}>
            <span className={`legend-swatch mh-sw lv${i + 1}`} />
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
