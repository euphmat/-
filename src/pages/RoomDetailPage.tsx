import { Building, CalendarPlus, Check, ChevronLeft, ChevronRight, DoorClosed, Info, Maximize, ShieldCheck, Star, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { canSeeDetails, displayTitle, eventKind } from '../components/reservation/display';
import { ReservationModal } from '../components/reservation/ReservationModal';
import { RoomImage } from '../components/room/RoomImage';
import { RoomStatusBadge } from '../components/room/RoomStatus';
import { roomStatusInfo } from '../components/room/roomStatusInfo';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { DatePicker } from '../components/ui/DatePicker';
import { Empty } from '../components/ui/Empty';
import { EquipmentIcon } from '../components/ui/EquipmentIcon';
import { ReservationLegend } from '../components/timeline/Legend';
import { TimeGrid, type GridColumn } from '../components/timeline/TimeGrid';
import { isBlocking, roomStateAt } from '../domain/availability';
import { getHolidayName } from '../domain/holidays';
import { addDays, dayOfWeek, formatDate, formatDateShort, formatRange, isDateStr, minutesToTime, minutesToTime2, nowMinutes, startOfWeek, toDateStr } from '../domain/time';
import { ROOM_TYPE_LABEL, type Reservation } from '../domain/types';
import { useCurrentUser, useDocumentTitle, useEquipmentMap, useNow, useSiteMap } from '../store/hooks';
import { toggleFavorite, useAppStore } from '../store/store';

export function RoomDetailPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const room = useAppStore((s) => s.rooms.find((r) => r.id === id));
  const settings = useAppStore((s) => s.settings);
  const index = useAppStore((s) => s.index);
  const reservations = useAppStore((s) => s.reservations);
  const fav = useAppStore((s) => s.favorites[s.currentUserId]?.includes(id) ?? false);
  const sites = useSiteMap();
  const eqMap = useEquipmentMap();
  const user = useCurrentUser();
  const now = useNow();
  const today = toDateStr(now);
  const [openId, setOpenId] = useState<string | null>(null);
  const site = room ? sites.get(room.siteId) : undefined;
  useDocumentTitle(room ? `${site?.name ?? ''} ${room.name}` : '会議室が見つかりません');

  const dateParam = params.get('date');
  const date = dateParam && isDateStr(dateParam) ? dateParam : today;
  const weekStart = startOfWeek(date);
  const setDate = (d: string) => setParams(d === today ? {} : { date: d }, { replace: true });

  const nowMin = nowMinutes(now);
  // 予約は日付・開始時刻順に並んでいるので、先頭から 8 件を拾えばよい（React Compiler が自動でメモ化する）
  const upcoming: Reservation[] = [];
  if (room) {
    for (const r of reservations) {
      if (r.roomId === room.id && isBlocking(r) && (r.date > today || (r.date === today && r.end > nowMin))) upcoming.push(r);
      if (upcoming.length >= 8) break;
    }
  }

  if (!room) {
    return (
      <div className="page">
        <Breadcrumb items={[{ label: '施設一覧', to: '/facilities' }, { label: '会議室の詳細' }]} />
        <div className="card">
          <Empty icon={<DoorClosed />} title="会議室が見つかりません">
            <p className="text-sm">削除されたか、URL が正しくない可能性があります。</p>
            <Link to="/facilities" className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
              施設一覧へ
            </Link>
          </Empty>
        </div>
      </div>
    );
  }

  const info = roomStatusInfo(roomStateAt(room, index, today, nowMinutes(now)), nowMinutes(now), settings);
  const columns: GridColumn[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    const holiday = getHolidayName(d);
    const w = dayOfWeek(d);
    return {
      key: d,
      roomId: room.id,
      date: d,
      title: formatDateShort(d),
      sub: holiday ?? (d === today ? '今日' : undefined),
      accent: d === today ? 'today' : holiday || w === 0 ? 'holiday' : w === 6 ? 'sat' : undefined,
      disabledReason: room.status !== 'active' ? '利用停止中' : undefined,
    };
  });
  const equipment = room.equipmentIds.map((eid) => eqMap.get(eid)).filter((e) => e != null);
  const hasFood = room.equipmentIds.includes('food');

  return (
    <div className="page">
      <Breadcrumb items={[{ label: '施設一覧', to: `/facilities?site=${room.siteId}` }, { label: `${site?.name ?? ''} ${room.name}` }]} />
      <div className="page-header">
        <div>
          <div className="muted text-sm">{site?.name}</div>
          <h1 className="page-title row-wrap" style={{ gap: 10 }}>
            {room.name}
            <RoomStatusBadge info={info} />
          </h1>
          <p className="page-desc">
            {ROOM_TYPE_LABEL[room.type]} ・ {room.floor}階 ・ 定員{room.capacity}名
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className={`btn btn-secondary fav-btn ${fav ? 'on' : ''}`} onClick={() => toggleFavorite(room.id)} aria-pressed={fav}>
            <Star /> {fav ? 'お気に入り登録済み' : 'お気に入りに追加'}
          </button>
          {room.status === 'active' ? (
            <Link to={`/reserve?room=${room.id}`} className="btn btn-primary">
              <CalendarPlus /> この会議室を予約する
            </Link>
          ) : (
            <button type="button" className="btn btn-primary" disabled>
              利用停止中
            </button>
          )}
        </div>
      </div>

      <div className="room-detail-top">
        <section className="card room-detail-media" aria-label="会議室の写真と説明">
          <RoomImage room={room} className="room-detail-img" />
          {room.description && <p className="room-detail-desc">{room.description}</p>}
        </section>

        <section className="card" aria-label="会議室の仕様">
          <div className="card-header">
            <h2 className="card-title">
              <Info aria-hidden="true" /> 基本情報
            </h2>
          </div>
          <div className="card-body stack" style={{ gap: 16 }}>
            <div className="spec-row">
              <div>
                <Users aria-hidden="true" />
                <span className="spec-label">定員</span>
                <span className="spec-value">{room.capacity}名</span>
              </div>
              <div>
                <Building aria-hidden="true" />
                <span className="spec-label">フロア</span>
                <span className="spec-value">{room.floor}階</span>
              </div>
              <div>
                <Maximize aria-hidden="true" />
                <span className="spec-label">広さ</span>
                <span className="spec-value">{room.area}㎡</span>
              </div>
            </div>
            <div>
              <div className="panel-section-title">設備</div>
              {equipment.length === 0 ? (
                <p className="muted text-sm">特記事項なし</p>
              ) : (
                <ul className="eq-list">
                  {equipment.map((eq) => (
                    <li key={eq.id}>
                      <span className="eq-icon">
                        <EquipmentIcon icon={eq.icon} />
                      </span>
                      <span>
                        {eq.name}
                        {room.equipmentNotes?.[eq.id] && <span className="muted text-sm">（{room.equipmentNotes[eq.id]}）</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="panel-section-title">ご利用にあたって</div>
              <ul className="check-list">
                <li>
                  <Check aria-hidden="true" />
                  利用時間は {minutesToTime(settings.openTime)}〜{minutesToTime(settings.closeTime)}（{settings.slotMinutes}分単位）です
                </li>
                {room.requiresApproval ? (
                  <li>
                    <ShieldCheck aria-hidden="true" />
                    予約は管理者の承認後に確定します
                  </li>
                ) : (
                  <li>
                    <Check aria-hidden="true" />
                    予約は登録と同時に確定します
                  </li>
                )}
                <li>
                  <Check aria-hidden="true" />
                  {hasFood ? '飲食可能です。利用後は清掃・ごみの持ち帰りをお願いします' : '飲食はご遠慮ください（飲み物は可）'}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  利用後は机・椅子・機器を元の状態に戻してください
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }} aria-labelledby="room-week-title">
        <div className="card-header">
          <h2 className="card-title" id="room-week-title">
            週間の予約状況
          </h2>
          <span className="card-sub hide-mobile">
            {formatDate(weekStart)} 〜 {formatDate(addDays(weekStart, 6))}
          </span>
          <span className="spacer" />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDate(today)} disabled={weekStart === startOfWeek(today)}>
              今週
            </button>
            <div className="btn-pair">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDate(addDays(weekStart, -7))} aria-label="前の週">
                <ChevronLeft />
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDate(addDays(weekStart, 7))} aria-label="次の週">
                <ChevronRight />
              </button>
            </div>
            <DatePicker size="sm" value={date} onChange={setDate} ariaLabel="表示する週の日付" />
          </div>
        </div>
        <div className="card-body">
          <TimeGrid
            columns={columns}
            onOpenReservation={setOpenId}
            onCreate={(roomId, d, start, end) => navigate(`/reserve?room=${roomId}&date=${d}&start=${minutesToTime2(start)}&end=${minutesToTime2(end)}`)}
            ariaLabel={`${room.name}の週間予約状況`}
            scrollKey={weekStart}
            minColWidth={110}
            hourHeight={44}
          />
          <ReservationLegend hint="空いている時間をクリック／ドラッグすると予約できます" />
        </div>
      </section>

      <section className="card" style={{ marginTop: 16 }} aria-labelledby="room-upcoming-title">
        <div className="card-header">
          <h2 className="card-title" id="room-upcoming-title">
            今後の予約
          </h2>
          <span className="spacer" />
          <Link to={`/calendar?site=${room.siteId}&view=week&room=${room.id}`} className="text-sm">
            カレンダーで見る
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="card-body muted text-sm">今後の予約はありません。</div>
        ) : (
          <ul className="upcoming-list">
            {upcoming.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setOpenId(r.id)}>
                  <span className="num upcoming-date">{formatDateShort(r.date)}</span>
                  <span className="num upcoming-time">{formatRange(r.start, r.end)}</span>
                  <span className={`upcoming-title ${canSeeDetails(r, user) ? '' : 'muted'}`}>{displayTitle(r, user)}</span>
                  {r.status === 'pending' ? (
                    <span className="badge badge-warning">承認待ち</span>
                  ) : (
                    eventKind(r, user.id) === 'mine' && <span className="badge badge-info">自分</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ReservationModal id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
