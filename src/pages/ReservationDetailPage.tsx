import { ArrowLeft, CalendarDays, CalendarX2, Repeat } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { canSeeDetails, displayTitle, eventKind } from '../components/reservation/display';
import { ReservationDetail } from '../components/reservation/ReservationDetail';
import { DayBar } from '../components/room/DayBar';
import { RoomImage } from '../components/room/RoomImage';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { Empty } from '../components/ui/Empty';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatDate, formatDateShort, formatRange } from '../domain/time';
import { ROOM_TYPE_LABEL } from '../domain/types';
import { isPast } from '../domain/validation';
import { useCurrentUser, useDocumentTitle, useNow, useRoomMap, useSiteMap } from '../store/hooks';
import { useAppStore } from '../store/store';

export function ReservationDetailPage() {
  const { id = '' } = useParams();
  const reservation = useAppStore((s) => s.reservations.find((r) => r.id === id));
  const reservations = useAppStore((s) => s.reservations);
  const index = useAppStore((s) => s.index);
  const user = useCurrentUser();
  const rooms = useRoomMap();
  const sites = useSiteMap();
  const now = useNow();
  useDocumentTitle(reservation ? `予約の詳細：${displayTitle(reservation, user)}` : '予約が見つかりません');

  const seriesId = reservation?.seriesId;
  const series = useMemo(() => (seriesId ? reservations.filter((r) => r.seriesId === seriesId) : []), [reservations, seriesId]);

  if (!reservation) {
    return (
      <div className="page">
        <Breadcrumb items={[{ label: '予約の確認・変更', to: '/reservations' }, { label: '予約の詳細' }]} />
        <div className="card">
          <Empty icon={<CalendarX2 />} title="予約が見つかりません">
            <p className="text-sm">削除されたか、URL が正しくない可能性があります。</p>
            <Link to="/reservations" className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
              予約の一覧へ戻る
            </Link>
          </Empty>
        </div>
      </div>
    );
  }

  const room = rooms.get(reservation.roomId);
  const site = room ? sites.get(room.siteId) : undefined;
  const sameDay = index
    .roomReservations(reservation.roomId, reservation.date)
    .filter((r) => r.status === 'confirmed' || r.status === 'pending' || r.id === reservation.id);
  const blocks = index.roomBlocks(reservation.roomId, reservation.date);
  const upcomingInSeries = series.filter((r) => !isPast(r, now) && (r.status === 'confirmed' || r.status === 'pending')).length;

  return (
    <div className="page">
      <Breadcrumb items={[{ label: '予約の確認・変更', to: '/reservations' }, { label: '予約の詳細' }]} />
      <div className="page-header">
        <div>
          <h1 className="page-title">{displayTitle(reservation, user)}</h1>
          <p className="page-desc">
            {formatDate(reservation.date)} {formatRange(reservation.start, reservation.end)}
            {room && ` ・ ${site?.name ?? ''} ${room.name}`}
          </p>
        </div>
        <div className="page-actions">
          <Link to="/reservations" className="btn btn-secondary">
            <ArrowLeft /> 一覧へ戻る
          </Link>
        </div>
      </div>

      <div className="detail-layout">
        <section className="card" aria-label="予約内容">
          <div className="card-header">
            <h2 className="card-title">予約内容</h2>
          </div>
          <div className="card-body">
            <ReservationDetail reservation={reservation} />
          </div>
        </section>

        <div className="stack" style={{ gap: 16 }}>
          {room && (
            <section className="card" aria-label="会議室">
              <RoomImage room={room} className="detail-room-img" />
              <div className="card-body">
                <div className="muted text-xs">{site?.name}</div>
                <h2 className="detail-room-name">
                  <Link to={`/rooms/${room.id}`}>{room.name}</Link>
                </h2>
                <div className="muted text-sm">
                  {ROOM_TYPE_LABEL[room.type]} ・ {room.floor}階 ・ 定員{room.capacity}名
                </div>
              </div>
            </section>
          )}

          <section className="card" aria-label="当日の会議室の予約状況">
            <div className="card-header">
              <h2 className="card-title">
                <CalendarDays aria-hidden="true" /> 当日の予約状況
              </h2>
              <span className="spacer" />
              <Link className="text-sm" to={`/calendar?site=${room?.siteId ?? ''}&date=${reservation.date}`}>
                カレンダーで見る
              </Link>
            </div>
            <div className="card-body">
              <DayBar roomId={reservation.roomId} date={reservation.date} window={{ start: reservation.start, end: reservation.end }} />
              <ul className="day-list" style={{ marginTop: 14 }}>
                {[...sameDay.map((r) => ({ kind: 'r' as const, start: r.start, r })), ...blocks.map((b) => ({ kind: 'b' as const, start: b.start, b }))]
                  .sort((a, b) => a.start - b.start)
                  .map((item) =>
                    item.kind === 'r' ? (
                      <li
                        key={item.r.id}
                        className={`day-list-item ${item.r.status === 'pending' ? 'pending' : ''} ${item.r.id === reservation.id ? 'current' : ''}`}
                      >
                        <span className="num">{formatRange(item.r.start, item.r.end)}</span>
                        {item.r.id === reservation.id ? (
                          <strong className="truncate">{displayTitle(item.r, user)}</strong>
                        ) : canSeeDetails(item.r, user) ? (
                          <Link to={`/reservations/${item.r.id}`} className="truncate">
                            {item.r.title}
                          </Link>
                        ) : (
                          <span className="truncate muted">{displayTitle(item.r, user)}</span>
                        )}
                        {item.r.id === reservation.id ? (
                          <span className="badge badge-info">この予約</span>
                        ) : (
                          eventKind(item.r, user.id) === 'mine' && <span className="badge badge-neutral">自分</span>
                        )}
                      </li>
                    ) : (
                      <li key={item.b.id} className="day-list-item block">
                        <span className="num">{formatRange(item.b.start, item.b.end)}</span>
                        <span className="truncate">利用停止：{item.b.reason}</span>
                      </li>
                    ),
                  )}
              </ul>
            </div>
          </section>

          {series.length > 1 && (
            <section className="card" aria-label="繰り返し予約">
              <div className="card-header">
                <h2 className="card-title">
                  <Repeat aria-hidden="true" /> 繰り返し予約
                </h2>
                <span className="spacer" />
                <span className="muted text-sm">
                  全{series.length}回・今後{upcomingInSeries}回
                </span>
              </div>
              <ul className="series-list">
                {series.map((r) => (
                  <li key={r.id} className={r.id === reservation.id ? 'current' : ''}>
                    {r.id === reservation.id ? (
                      <span className="series-date num">{formatDateShort(r.date)}</span>
                    ) : (
                      <Link to={`/reservations/${r.id}`} className="series-date num">
                        {formatDateShort(r.date)}
                      </Link>
                    )}
                    <span className="num muted text-sm">{formatRange(r.start, r.end)}</span>
                    <span className="spacer" />
                    <StatusBadge status={r.status} past={isPast(r, now)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
