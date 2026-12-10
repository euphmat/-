import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { isBlocking, pickRange } from '../../domain/availability';
import { ceilTo, floorTo, formatRange, minutesToTime, nowMinutes, toDateStr } from '../../domain/time';
import type { DateStr, Room } from '../../domain/types';
import { useCurrentUser, useNow, useSiteMap } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { canSeeDetails, displayTitle, eventKind } from '../reservation/display';
import { notifyPickError } from './pickError';

export interface TimelineProps {
  rooms: Room[];
  date: DateStr;
  selectedRoomId?: string;
  onSelectRoom?: (roomId: string) => void;
  /** 検索条件の時間帯（空いている部屋に「空き」を表示） */
  highlight?: { start: number; end: number };
  onOpenReservation: (id: string) => void;
  onCreate: (roomId: string, start: number, end: number) => void;
  showSite?: boolean;
  hourWidth?: number;
}

interface Drag {
  roomId: string;
  anchor: number;
  current: number;
  moved: boolean;
}

/**
 * 会議室 × 時間の横型タイムライン。
 * 空いている場所をドラッグ（またはクリック）すると、その時間で予約登録へ進む。
 */
export function Timeline({ rooms, date, selectedRoomId, onSelectRoom, highlight, onOpenReservation, onCreate, showSite, hourWidth = 72 }: TimelineProps) {
  const settings = useAppStore((s) => s.settings);
  const index = useAppStore((s) => s.index);
  const user = useCurrentUser();
  const sites = useSiteMap();
  const now = useNow();
  const [drag, setDrag] = useState<Drag | null>(null);
  const trackRect = useRef<DOMRect | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const rangeStart = Math.floor(settings.openTime / 60) * 60;
  const rangeEnd = Math.ceil(settings.closeTime / 60) * 60;
  const hours = useMemo(() => {
    const out: number[] = [];
    for (let m = rangeStart; m < rangeEnd; m += 60) out.push(m);
    return out;
  }, [rangeStart, rangeEnd]);
  const pxPerMin = hourWidth / 60;
  const trackWidth = (rangeEnd - rangeStart) * pxPerMin;
  const x = (m: number) => (m - rangeStart) * pxPerMin;

  const today = toDateStr(now);
  const nowMin = nowMinutes(now);
  const isToday = date === today;
  const isPastDate = date < today;
  const pastUntil = isPastDate ? rangeEnd : isToday ? Math.min(rangeEnd, Math.max(rangeStart, nowMin)) : rangeStart;
  const earliestStart = isToday ? floorTo(nowMin, settings.slotMinutes) : isPastDate ? Infinity : settings.openTime;

  // 表示開始位置: 当日は現在時刻の1時間前、それ以外は 9:00
  const initialMinute = isToday ? Math.max(rangeStart, Math.min(nowMin - 60, rangeEnd - 6 * 60)) : 9 * 60;
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, (initialMinute - rangeStart) * pxPerMin);
    // 日付が変わったときだけスクロール位置を合わせる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, rangeStart, pxPerMin]);

  const minuteAt = (clientX: number) => {
    const rect = trackRect.current;
    if (!rect) return rangeStart;
    const m = rangeStart + (clientX - rect.left) / pxPerMin;
    return Math.min(settings.closeTime, Math.max(settings.openTime, m));
  };

  const busyOf = (roomId: string) => index.busyRanges(roomId, date);

  const finishCreate = (roomId: string, anchor: number, current: number, moved: boolean) => {
    const res = pickRange({ busy: busyOf(roomId), anchor, current, moved, earliest: isPastDate ? Infinity : earliestStart, settings });
    if (res.ok) onCreate(roomId, res.start, res.end);
    else notifyPickError(res.reason);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>, room: Room) => {
    if (e.button !== 0 || room.status !== 'active') return;
    if ((e.target as HTMLElement).closest('.tl-ev, .tl-block')) return;
    trackRect.current = e.currentTarget.getBoundingClientRect();
    const m = minuteAt(e.clientX);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ roomId: room.id, anchor: m, current: m, moved: false });
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const m = minuteAt(e.clientX);
    setDrag({ ...drag, current: m, moved: drag.moved || Math.abs(m - drag.anchor) >= settings.slotMinutes / 2 });
  };
  const onPointerUp = () => {
    if (!drag) return;
    const d = drag;
    setDrag(null);
    finishCreate(d.roomId, d.anchor, d.current, d.moved);
  };

  const highlightFree = (roomId: string) => {
    if (!highlight || highlight.end <= highlight.start) return false;
    return !busyOf(roomId).some((b) => b.start < highlight.end && highlight.start < b.end);
  };

  return (
    <div className="tl" style={{ ['--hour-w' as string]: `${hourWidth}px` }}>
      <div className="tl-scroll" ref={scrollRef}>
        <div className="tl-grid" style={{ width: 260 + trackWidth }} role="grid" aria-label={`${date} の会議室の予約状況`}>
          <div className="tl-row tl-head" role="row">
            <div className="tl-name" role="columnheader">
              会議室名
            </div>
            <div className="tl-cap" role="columnheader">
              定員
            </div>
            <div className="tl-track tl-track-head" style={{ width: trackWidth }}>
              {hours.map((m) => (
                <div key={m} className="tl-hour" style={{ left: x(m), width: hourWidth }}>
                  {minutesToTime(m)}
                </div>
              ))}
              {isToday && nowMin >= rangeStart && nowMin <= rangeEnd && <div className="tl-now-head" style={{ left: x(nowMin) }} />}
            </div>
          </div>
          {rooms.map((room) => {
            const list = index.roomReservations(room.id, date).filter(isBlocking);
            const blocks = index.roomBlocks(room.id, date);
            const free = highlightFree(room.id);
            const selected = room.id === selectedRoomId;
            const dragging = drag?.roomId === room.id;
            const ds = dragging ? floorTo(Math.min(drag.anchor, drag.current), settings.slotMinutes) : 0;
            const de = dragging ? Math.max(ds + settings.slotMinutes, ceilTo(Math.max(drag.anchor, drag.current), settings.slotMinutes)) : 0;
            return (
              <div key={room.id} className={`tl-row ${selected ? 'selected' : ''} ${room.status !== 'active' ? 'suspended' : ''}`} role="row">
                <div className="tl-name" role="rowheader">
                  <button type="button" className="tl-room-btn" onClick={() => onSelectRoom?.(room.id)} aria-pressed={selected}>
                    {showSite && <span className="tl-site">{sites.get(room.siteId)?.name}</span>}
                    <span className="truncate">{room.name}</span>
                  </button>
                </div>
                <div className="tl-cap num">{room.capacity}名</div>
                <div
                  className="tl-track"
                  style={{ width: trackWidth }}
                  onPointerDown={(e) => onPointerDown(e, room)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={() => setDrag(null)}
                  data-testid={`track-${room.id}`}
                  title={room.status === 'active' ? 'ドラッグして予約' : '利用停止中'}
                >
                  {pastUntil > rangeStart && <div className="tl-past" style={{ left: 0, width: x(pastUntil) }} />}
                  {room.status !== 'active' && (
                    <div className="tl-block" style={{ left: 0, width: trackWidth }}>
                      <span>利用停止中</span>
                    </div>
                  )}
                  {free && highlight && !dragging && (
                    <div className="tl-free" style={{ left: x(highlight.start) + 2, width: Math.max(24, x(highlight.end) - x(highlight.start) - 4) }}>
                      空き
                    </div>
                  )}
                  {blocks.map((b) => (
                    <div key={b.id} className="tl-block" style={{ left: x(Math.max(b.start, rangeStart)), width: (Math.min(b.end, rangeEnd) - Math.max(b.start, rangeStart)) * pxPerMin }} title={`${formatRange(b.start, b.end)} ${b.reason}`}>
                      <span>{b.reason}</span>
                    </div>
                  ))}
                  {list.map((r) => {
                    const kind = eventKind(r, user.id);
                    const w = (r.end - r.start) * pxPerMin;
                    const label = displayTitle(r, user);
                    return (
                      <button
                        type="button"
                        key={r.id}
                        className={`tl-ev ev-${kind}`}
                        style={{ left: x(r.start) + 1, width: Math.max(6, w - 2) }}
                        onClick={() => onOpenReservation(r.id)}
                        title={`${formatRange(r.start, r.end)} ${label}${r.status === 'pending' ? '（承認待ち）' : ''}`}
                        aria-label={`${formatRange(r.start, r.end)} ${label}${r.status === 'pending' ? ' 承認待ち' : ''}`}
                      >
                        {w >= 46 && <span className="truncate">{canSeeDetails(r, user) ? r.title : '予約済み'}</span>}
                      </button>
                    );
                  })}
                  {dragging && (
                    <div className="tl-drag" style={{ left: x(ds), width: (de - ds) * pxPerMin }}>
                      {formatRange(ds, de)}
                    </div>
                  )}
                  {isToday && nowMin >= rangeStart && nowMin <= rangeEnd && <div className="tl-now" style={{ left: x(nowMin) }} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

