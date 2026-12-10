import { Check, Info, Maximize, ShieldCheck, Star, Users } from 'lucide-react';
import { Building } from 'lucide-react';
import { Link } from 'react-router';
import { ROOM_TYPE_LABEL, type Room } from '../../domain/types';
import { useAppStore } from '../../store/store';
import { useEquipmentMap, useSiteMap } from '../../store/hooks';
import { toggleFavorite } from '../../store/store';
import { RoomImage } from './RoomImage';

interface Props {
  room: Room | undefined;
  reserveHref: string;
}

/** 選択中の会議室の詳細（ホーム右側） */
export function RoomPanel({ room, reserveHref }: Props) {
  const sites = useSiteMap();
  const eqMap = useEquipmentMap();
  const favorites = useAppStore((s) => s.favorites[s.currentUserId]);
  if (!room) {
    return (
      <aside className="card room-panel">
        <div className="card-body muted text-sm">会議室を選択すると詳細が表示されます。</div>
      </aside>
    );
  }
  const fav = favorites?.includes(room.id) ?? false;
  return (
    <aside className="card room-panel" aria-label="会議室の詳細">
      <div className="card-header">
        <h2 className="card-title">
          <Info aria-hidden="true" />
          会議室の詳細
        </h2>
        <span className="spacer" />
        <button
          type="button"
          className={`icon-btn icon-btn-sm fav-btn ${fav ? 'on' : ''}`}
          onClick={() => toggleFavorite(room.id)}
          aria-pressed={fav}
          aria-label={fav ? 'お気に入りから外す' : 'お気に入りに追加'}
          title={fav ? 'お気に入りから外す' : 'お気に入りに追加'}
        >
          <Star />
        </button>
      </div>
      <div className="card-body">
        <RoomImage room={room} className="room-panel-img" />
        <h3 className="room-panel-name">
          {sites.get(room.siteId)?.name} {room.name}
        </h3>
        <div className="muted text-sm">{ROOM_TYPE_LABEL[room.type]}</div>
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
        <div className="panel-section-title">設備</div>
        <ul className="check-list">
          {room.equipmentIds.length === 0 && <li className="muted">特記事項なし</li>}
          {room.equipmentIds.map((id) => (
            <li key={id}>
              <Check aria-hidden="true" />
              {eqMap.get(id)?.name ?? id}
              {room.equipmentNotes?.[id] && <span className="muted">（{room.equipmentNotes[id]}）</span>}
            </li>
          ))}
        </ul>
        {room.requiresApproval && (
          <div className="alert alert-info" style={{ marginTop: 12, padding: '8px 10px' }}>
            <ShieldCheck />
            <span className="text-sm">この会議室の利用には管理者の承認が必要です</span>
          </div>
        )}
        {room.status !== 'active' && (
          <div className="alert alert-warning" style={{ marginTop: 12, padding: '8px 10px' }}>
            <Info />
            <span className="text-sm">現在利用停止中です</span>
          </div>
        )}
        <div className="stack" style={{ gap: 8, marginTop: 16 }}>
          {room.status === 'active' ? (
            <Link to={reserveHref} className="btn btn-primary btn-lg btn-block" data-testid="panel-reserve">
              この会議室を予約する
            </Link>
          ) : (
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled>
              利用停止中
            </button>
          )}
          <Link to={`/rooms/${room.id}`} className="btn btn-secondary btn-block">
            詳細を見る
          </Link>
        </div>
      </div>
    </aside>
  );
}
