import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { isBlocking, pickRange } from '../../domain/availability';
import { ceilTo, floorTo, formatRange, minutesToTime, nowMinutes, toDateStr } from '../../domain/time';
import type { DateStr } from '../../domain/types';
import { useCurrentUser, useNow } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { canSeeDetails, displayTitle, eventKind } from '../reservation/display';
import { notifyPickError } from './pickError';

export interface GridColumn {
  key: string;
  roomId: string;
  date: DateStr;
  title: ReactNode;
  sub?: ReactNode;
  /** 予約できない理由（利用停止中・休日など）。指定時は列全体を斜線表示 */
  disabledReason?: string;
  /** 見出しの強調（今日の列など） */
  accent?: 'today' | 'holiday' | 'sat';
}

interface Props {
  columns: GridColumn[];
  onOpenReservation: (id: string) => void;
  onCreate: (roomId: string, date: DateStr, start: number, end: number) => void;
  hourHeight?: number;
  minColWidth?: number;
  ariaLabel: string;
  /** 表示開始位置を合わせ直すきっかけ（日付など） */
  scrollKey?: string;
}

interface Drag {
  key: string;
  anchor: number;
  current: number;
  moved: boolean;
}

/**
 * 縦型の時間グリッド（列 = 会議室 または 日付）。
 * 空き時間をクリック／ドラッグすると、その時間で予約登録へ進む。
 */
export function TimeGrid({ columns, onOpenReservation, onCreate, hourHeight = 52, minColWidth = 128, ariaLabel, scrollKey }: Props) {
  const settings = useAppStore((s) => s.settings);
  const index = useAppStore((s) => s.index);
  const user = useCurrentUser();
  const now = useNow();
  const [drag, setDrag] = useState<Drag | null>(null);
  const colRect = useRef<DOMRect | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const rangeStart = Math.floor(settings.openTime / 60) * 60;
  const rangeEnd = Math.ceil(settings.closeTime / 60) * 60;
  const pxPerMin = hourHeight / 60;
  const height = (rangeEnd - rangeStart) * pxPerMin;
  const y = (m: number) => (Math.min(rangeEnd, Math.max(rangeStart, m)) - rangeStart) * pxPerMin;
  const hours = useMemo(() => {
    const out: number[] = [];
    for (let m = rangeStart; m < rangeEnd; m += 60) out.push(m);
    return out;
  }, [rangeStart, rangeEnd]);

  const today = toDateStr(now);
  const nowMin = nowMinutes(now);
  const showsToday = columns.some((c) => c.date === today);

  // 初期表示: 今日を含む場合は現在時刻の1時間前、それ以外は 8:30 付近
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = showsToday ? nowMin - 60 : 8 * 60 + 30;
    el.scrollTop = Math.max(0, (target - rangeStart) * pxPerMin);
    // 表示対象が変わったときだけ合わせる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollKey]);

  const minuteAt = (clientY: number) => {
    const rect = colRect.current;
    if (!rect) return rangeStart;
    const m = rangeStart + (clientY - rect.top) / pxPerMin;
    return Math.min(settings.closeTime, Math.max(settings.openTime, m));
  };

  const earliestFor = (date: DateStr) => (date < today ? Infinity : date === today ? floorTo(nowMin, settings.slotMinutes) : settings.openTime);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>, col: GridColumn) => {
    if (e.button !== 0 || col.disabledReason) return;
    if ((e.target as HTMLElement).closest('.tg-ev, .tg-block')) return;
    colRect.current = e.currentTarget.getBoundingClientRect();
    const m = minuteAt(e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ key: col.key, anchor: m, current: m, moved: false });
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const m = minuteAt(e.clientY);
    setDrag({ ...drag, current: m, moved: drag.moved || Math.abs(m - drag.anchor) >= settings.slotMinutes / 2 });
  };
  const onPointerUp = (col: GridColumn) => {
    if (!drag) return;
    const d = drag;
    setDrag(null);
    const res = pickRange({
      busy: index.busyRanges(col.roomId, col.date),
      anchor: d.anchor,
      current: d.current,
      moved: d.moved,
      earliest: earliestFor(col.date),
      settings,
    });
    if (res.ok) onCreate(col.roomId, col.date, res.start, res.end);
    else notifyPickError(res.reason);
  };

  return (
    <div className="tg" style={{ ['--hour-h' as string]: `${hourHeight}px` }}>
      <div className="tg-scroll" ref={scrollRef}>
        <div
          className="tg-inner"
          style={{ gridTemplateColumns: `56px repeat(${columns.length}, minmax(${minColWidth}px, 1fr))`, minWidth: 56 + columns.length * minColWidth }}
          role="grid"
          aria-label={ariaLabel}
        >
          <div className="tg-corner" aria-hidden="true" />
          {columns.map((c) => (
            <div key={c.key} className={`tg-head ${c.accent ?? ''}`} role="columnheader">
              <div className="tg-head-title">{c.title}</div>
              {c.sub && <div className="tg-head-sub">{c.sub}</div>}
            </div>
          ))}

          <div className="tg-gutter" style={{ height }} aria-hidden="true">
            {hours.map((m) => (
              <div key={m} className="tg-hour" style={{ top: y(m) }}>
                {minutesToTime(m)}
              </div>
            ))}
            {showsToday && nowMin >= rangeStart && nowMin <= rangeEnd && (
              <div className="tg-now-label" style={{ top: y(nowMin) }}>
                {minutesToTime(nowMin)}
              </div>
            )}
          </div>

          {columns.map((col) => {
            const list = index.roomReservations(col.roomId, col.date).filter(isBlocking);
            const blocks = index.roomBlocks(col.roomId, col.date);
            const isToday = col.date === today;
            const pastUntil = col.date < today ? rangeEnd : isToday ? nowMin : rangeStart;
            const dragging = drag?.key === col.key;
            const ds = dragging ? floorTo(Math.min(drag.anchor, drag.current), settings.slotMinutes) : 0;
            const de = dragging ? Math.max(ds + settings.slotMinutes, ceilTo(Math.max(drag.anchor, drag.current), settings.slotMinutes)) : 0;
            return (
              <div
                key={col.key}
                className={`tg-col ${col.disabledReason ? 'disabled' : ''} ${col.accent === 'today' ? 'today' : ''}`}
                style={{ height }}
                role="gridcell"
                onPointerDown={(e) => onPointerDown(e, col)}
                onPointerMove={onPointerMove}
                onPointerUp={() => onPointerUp(col)}
                onPointerCancel={() => setDrag(null)}
                title={col.disabledReason ?? 'クリックまたはドラッグして予約'}
                data-testid={`col-${col.key}`}
              >
                {pastUntil > rangeStart && <div className="tg-past" style={{ height: y(pastUntil) }} />}
                {settings.openTime > rangeStart && <div className="tg-closed" style={{ top: 0, height: y(settings.openTime) }} />}
                {settings.closeTime < rangeEnd && <div className="tg-closed" style={{ top: y(settings.closeTime), bottom: 0 }} />}
                {col.disabledReason && (
                  <div className="tg-block tg-disabled" style={{ top: 0, height }}>
                    <span>{col.disabledReason}</span>
                  </div>
                )}
                {blocks.map((b) => (
                  <div key={b.id} className="tg-block" style={{ top: y(b.start), height: y(b.end) - y(b.start) }} title={`${formatRange(b.start, b.end)} ${b.reason}`}>
                    <span>{b.reason}</span>
                  </div>
                ))}
                {list.map((r) => {
                  const kind = eventKind(r, user.id);
                  const h = (r.end - r.start) * pxPerMin;
                  const label = displayTitle(r, user);
                  const status = r.status === 'pending' ? '（承認待ち）' : '';
                  return (
                    <button
                      type="button"
                      key={r.id}
                      className={`tg-ev ev-${kind} ${h < 34 ? 'short' : ''}`}
                      style={{ top: y(r.start) + 1, height: Math.max(16, h - 2) }}
                      onClick={() => onOpenReservation(r.id)}
                      title={`${formatRange(r.start, r.end)} ${label}${status}`}
                      aria-label={`${formatRange(r.start, r.end)} ${label}${status}`}
                    >
                      <span className="tg-ev-title">{canSeeDetails(r, user) ? r.title : '予約済み'}</span>
                      <span className="tg-ev-time num">{formatRange(r.start, r.end)}</span>
                    </button>
                  );
                })}
                {dragging && (
                  <div className="tg-drag" style={{ top: y(ds), height: (de - ds) * pxPerMin }}>
                    {formatRange(ds, de)}
                  </div>
                )}
                {isToday && nowMin >= rangeStart && nowMin <= rangeEnd && <div className="tg-now" style={{ top: y(nowMin) }} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
