import { Building, CalendarPlus, Clock, LayoutGrid, List, Map as MapIcon, Maximize, RotateCcw, ShieldCheck, Star, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { FloorMap, type FacilityItem } from '../components/room/FloorMap';
import { RoomImage } from '../components/room/RoomImage';
import { RoomStatusBadge } from '../components/room/RoomStatus';
import { roomStatusInfo, type RoomStatusInfo } from '../components/room/roomStatusInfo';
import { DatePicker } from '../components/ui/DatePicker';
import { Empty } from '../components/ui/Empty';
import { EquipmentIcon } from '../components/ui/EquipmentIcon';
import { TimeSelect } from '../components/ui/TimeSelect';
import { roomStateAt } from '../domain/availability';
import { floorTo, formatDateShort, minutesToTime, minutesToTime2, nowMinutes, toDateStr } from '../domain/time';
import { ROOM_TYPE_LABEL, ROOM_TYPES, type Room, type RoomType } from '../domain/types';
import { useDocumentTitle, useEquipmentMap, useNow, useSiteMap, useSiteRooms, useSortedSites } from '../store/hooks';
import { toggleFavorite, useAppStore } from '../store/store';

type View = 'grid' | 'list' | 'map';
const VIEWS: { key: View; label: string; icon: typeof List }[] = [
  { key: 'grid', label: 'カード', icon: LayoutGrid },
  { key: 'list', label: '一覧', icon: List },
  { key: 'map', label: 'フロアマップ', icon: MapIcon },
];

export function FacilitiesPage() {
  useDocumentTitle('施設一覧');
  const [params, setParams] = useSearchParams();
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const settings = useAppStore((s) => s.settings);
  const index = useAppStore((s) => s.index);
  const allRooms = useAppStore((s) => s.rooms);

  const siteParam = params.get('site');
  const site = siteParam && siteMap.has(siteParam) ? siteParam : 'all';
  const viewParam = params.get('view') as View | null;
  const view: View = viewParam && VIEWS.some((v) => v.key === viewParam) ? viewParam : 'grid';
  const typeParam = params.get('type') as RoomType | null;
  const type = typeParam && ROOM_TYPES.includes(typeParam) ? typeParam : null;
  const onlyFree = params.get('free') === '1';
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value == null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  // 表示時点（未指定なら現在時刻に追従）
  const liveNow = useNow();
  const [at, setAt] = useState<{ date: string; minute: number } | null>(null);
  const date = at?.date ?? toDateStr(liveNow);
  const minute = at?.minute ?? nowMinutes(liveNow);

  const rooms = useSiteRooms(site);
  const items = useMemo<FacilityItem[]>(
    () =>
      rooms.map((room) => {
        const info = roomStatusInfo(roomStateAt(room, index, date, minute), minute, settings);
        return { room, info, match: (!type || room.type === type) && (!onlyFree || info.tone === 'free') };
      }),
    [rooms, index, date, minute, settings, type, onlyFree],
  );
  const visible = items.filter((x) => x.match);
  const count = (tone: RoomStatusInfo['tone']) => visible.filter((x) => x.info.tone === tone).length;
  const typesInSite = ROOM_TYPES.filter((t) => rooms.some((r) => r.type === t));

  const reserveHref = (room: Room) =>
    at ? `/reserve?room=${room.id}&date=${date}&start=${minutesToTime2(floorTo(minute, settings.slotMinutes))}` : `/reserve?room=${room.id}`;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">施設一覧</h1>
          <p className="page-desc">拠点ごとの会議室と、現在の利用状況を確認できます。フロアマップでは各フロアの配置と空き状況が一目でわかります。</p>
        </div>
        <div className="page-actions">
          <div className="segmented" role="group" aria-label="表示切替">
            {VIEWS.map((v) => (
              <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setParam('view', v.key === 'grid' ? null : v.key)}>
                <v.icon aria-hidden="true" />
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="tabs" role="tablist" aria-label="拠点" style={{ padding: '0 12px' }}>
          {[{ id: 'all', name: 'すべての拠点' }, ...sites].map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={site === s.id}
              onClick={() => setParam('site', s.id === 'all' ? null : s.id)}
            >
              {s.name}
              <span className="count">{s.id === 'all' ? allRooms.length : allRooms.filter((r) => r.siteId === s.id).length}</span>
            </button>
          ))}
        </div>
        <div className="card-body facility-toolbar">
          <div className="row-wrap" style={{ gap: 6 }}>
            <button type="button" className="chip" aria-pressed={!type} onClick={() => setParam('type', null)}>
              すべての種別
            </button>
            {typesInSite.map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={type === t} onClick={() => setParam('type', type === t ? null : t)}>
                {ROOM_TYPE_LABEL[t]}
              </button>
            ))}
            <label className="switch" style={{ marginLeft: 8 }}>
              <input type="checkbox" checked={onlyFree} onChange={(e) => setParam('free', e.target.checked ? '1' : null)} />
              <span className="switch-track" />
              <span className="text-sm">空室のみ</span>
            </label>
          </div>
        </div>
      </div>

      <div className="facility-summary-bar">
        <div className="facility-summary" aria-live="polite">
          <strong className="num">{visible.length}</strong>室
          <span className="dot-sep" />
          <span className="status-dot free" aria-hidden="true" /> 空室 <strong className="num">{count('free')}</strong>
          <span className="dot-sep" />
          <span className="status-dot busy" aria-hidden="true" /> 使用中 <strong className="num">{count('busy')}</strong>
          <span className="dot-sep" />
          <span className="status-dot blocked" aria-hidden="true" /> 利用停止 <strong className="num">{count('blocked')}</strong>
        </div>
        <div className="facility-at" role="group" aria-label="表示する日時">
          <Clock aria-hidden="true" />
          <span className="text-sm muted nowrap">表示時点</span>
          <DatePicker size="sm" value={date} onChange={(d) => setAt({ date: d, minute })} ariaLabel="表示する日付" />
          <TimeSelect size="sm" value={floorTo(minute, settings.slotMinutes)} onChange={(m) => setAt({ date, minute: m })} ariaLabel="表示する時刻" />
          {at ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAt(null)}>
              <RotateCcw /> 現在に戻す
            </button>
          ) : (
            <span className="badge badge-success live-badge" title={`${formatDateShort(date)} ${minutesToTime(minute)} 時点`}>
              <span className="status-dot free" aria-hidden="true" />
              現在
            </span>
          )}
        </div>
      </div>

      {view === 'map' ? (
        <FloorMap items={items} sites={site === 'all' ? sites : sites.filter((s) => s.id === site)} />
      ) : visible.length === 0 ? (
        <div className="card">
          <Empty title="条件に一致する会議室がありません">
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => setParams({}, { replace: true })}>
              条件をクリア
            </button>
          </Empty>
        </div>
      ) : view === 'grid' ? (
        <div className="facility-grid">
          {visible.map((x) => (
            <FacilityCard key={x.room.id} item={x} reserveHref={reserveHref(x.room)} showSite={site === 'all'} />
          ))}
        </div>
      ) : (
        <FacilityTable items={visible} reserveHref={reserveHref} />
      )}
    </div>
  );
}

function FacilityCard({ item, reserveHref, showSite }: { item: FacilityItem; reserveHref: string; showSite: boolean }) {
  const { room, info } = item;
  const sites = useSiteMap();
  const eqMap = useEquipmentMap();
  const fav = useAppStore((s) => s.favorites[s.currentUserId]?.includes(room.id) ?? false);
  return (
    <article className="card facility-card" data-testid={`facility-${room.id}`}>
      <div className="facility-img-wrap">
        <Link to={`/rooms/${room.id}`} tabIndex={-1} aria-hidden="true">
          <RoomImage room={room} className="facility-img" />
        </Link>
        <div className="facility-badge">
          <RoomStatusBadge info={info} />
        </div>
        <button
          type="button"
          className={`icon-btn icon-btn-sm fav-btn facility-fav ${fav ? 'on' : ''}`}
          onClick={() => toggleFavorite(room.id)}
          aria-pressed={fav}
          aria-label={fav ? `${room.name}をお気に入りから外す` : `${room.name}をお気に入りに追加`}
          title={fav ? 'お気に入りから外す' : 'お気に入りに追加'}
        >
          <Star />
        </button>
      </div>
      <div className="facility-body">
        {showSite && <div className="muted text-xs">{sites.get(room.siteId)?.name}</div>}
        <h2 className="facility-name">
          <Link to={`/rooms/${room.id}`}>{room.name}</Link>
          {room.requiresApproval && (
            <span className="badge badge-warning" title="利用には管理者の承認が必要です">
              <ShieldCheck /> 承認制
            </span>
          )}
        </h2>
        <div className="facility-specs">
          <span>{ROOM_TYPE_LABEL[room.type]}</span>
          <span>
            <Users aria-hidden="true" /> {room.capacity}名
          </span>
          <span>
            <Building aria-hidden="true" /> {room.floor}階
          </span>
          <span>
            <Maximize aria-hidden="true" /> {room.area}㎡
          </span>
        </div>
        <div className="facility-eq" aria-label="設備">
          {room.equipmentIds.map((id) => {
            const eq = eqMap.get(id);
            return eq ? (
              <span key={id} className="eq-icon" title={eq.name}>
                <EquipmentIcon icon={eq.icon} />
                <span className="sr-only">{eq.name}</span>
              </span>
            ) : null;
          })}
        </div>
        <div className={`facility-state ${info.tone}`}>{info.detail}</div>
      </div>
      <div className="facility-foot">
        <Link to={`/rooms/${room.id}`} className="btn btn-secondary btn-sm">
          詳細
        </Link>
        {room.status === 'active' ? (
          <Link to={reserveHref} className="btn btn-primary btn-sm">
            <CalendarPlus /> 予約する
          </Link>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" disabled>
            利用停止中
          </button>
        )}
      </div>
    </article>
  );
}

function FacilityTable({ items, reserveHref }: { items: FacilityItem[]; reserveHref: (room: Room) => string }) {
  const sites = useSiteMap();
  const eqMap = useEquipmentMap();
  return (
    <div className="card">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>会議室</th>
              <th>種別</th>
              <th className="right">定員</th>
              <th className="right">フロア</th>
              <th>設備</th>
              <th>状況</th>
              <th aria-label="操作" />
            </tr>
          </thead>
          <tbody>
            {items.map(({ room, info }) => (
              <tr key={room.id}>
                <td>
                  <div className="muted text-xs">{sites.get(room.siteId)?.name}</div>
                  <Link to={`/rooms/${room.id}`} style={{ fontWeight: 700 }}>
                    {room.name}
                  </Link>
                  {room.requiresApproval && (
                    <span className="badge badge-warning" style={{ marginLeft: 6 }}>
                      承認制
                    </span>
                  )}
                </td>
                <td className="nowrap">{ROOM_TYPE_LABEL[room.type]}</td>
                <td className="right num">{room.capacity}名</td>
                <td className="right num">{room.floor}階</td>
                <td>
                  <div className="facility-eq">
                    {room.equipmentIds.map((id) => {
                      const eq = eqMap.get(id);
                      return eq ? (
                        <span key={id} className="eq-icon" title={eq.name}>
                          <EquipmentIcon icon={eq.icon} />
                          <span className="sr-only">{eq.name}</span>
                        </span>
                      ) : null;
                    })}
                  </div>
                </td>
                <td>
                  <RoomStatusBadge info={info} />
                  <div className="muted text-xs" style={{ marginTop: 2 }}>
                    {info.detail}
                  </div>
                </td>
                <td className="nowrap" style={{ textAlign: 'right' }}>
                  {room.status === 'active' && (
                    <Link to={reserveHref(room)} className="btn btn-outline btn-sm">
                      予約する
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
