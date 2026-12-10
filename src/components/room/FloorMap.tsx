import { ArrowUpDown, Building2 } from 'lucide-react';
import { Link } from 'react-router';
import type { Room, Site } from '../../domain/types';
import type { RoomStatusInfo } from './roomStatusInfo';

export interface FacilityItem {
  room: Room;
  info: RoomStatusInfo;
  /** 絞り込み条件に一致するか（一致しない会議室は薄く表示） */
  match: boolean;
}

const MAIN_TYPES: Room['type'][] = ['large', 'meeting', 'reception'];

/** 拠点・フロアごとの簡易フロアマップ（会議室の広さに比例した配置図） */
export function FloorMap({ items, sites }: { items: FacilityItem[]; sites: Site[] }) {
  const groups = sites
    .map((site) => ({ site, items: items.filter((x) => x.room.siteId === site.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="legend fp-legend" aria-label="凡例">
        <span className="legend-item">
          <span className="fp-sw free" /> 空室
        </span>
        <span className="legend-item">
          <span className="fp-sw busy" /> 使用中
        </span>
        <span className="legend-item">
          <span className="fp-sw blocked" /> 利用停止・メンテナンス
        </span>
        <span className="legend-item">
          <span className="fp-sw fixed" /> 共用部
        </span>
        <span className="muted">会議室をクリックすると詳細を表示します</span>
      </div>
      {groups.map(({ site, items: siteItems }) => {
        const floors = [...new Set(siteItems.map((x) => x.room.floor))].sort((a, b) => b - a);
        return (
          <section key={site.id} className="card" aria-label={`${site.name}のフロアマップ`}>
            <div className="card-header">
              <h2 className="card-title">
                <Building2 aria-hidden="true" /> {site.name}
              </h2>
              <span className="muted text-sm">{site.area}</span>
            </div>
            <div className="card-body stack" style={{ gap: 14 }}>
              {floors.map((floor) => (
                <Floor key={floor} floor={floor} items={siteItems.filter((x) => x.room.floor === floor).sort((a, b) => a.room.order - b.room.order)} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Floor({ floor, items }: { floor: number; items: FacilityItem[] }) {
  const main = items.filter((x) => MAIN_TYPES.includes(x.room.type));
  const sub = items.filter((x) => !MAIN_TYPES.includes(x.room.type));
  const top = main.length ? main : sub;
  const bottom = main.length ? sub : [];
  return (
    <div className="fp" data-testid={`floor-${floor}`}>
      <div className="fp-floor" aria-label={`${floor}階`}>
        <span className="num">{floor}</span>
        <small>F</small>
      </div>
      <div className="fp-plan">
        <div className="fp-row fp-top">
          {top.map((x) => (
            <RoomTile key={x.room.id} item={x} />
          ))}
        </div>
        <div className="fp-corridor" aria-hidden="true">
          <span>通路</span>
        </div>
        <div className="fp-row fp-bottom">
          <div className="fp-fixed" aria-hidden="true">
            <ArrowUpDown size={14} /> EV
          </div>
          <div className="fp-fixed" aria-hidden="true">
            WC
          </div>
          {bottom.map((x) => (
            <RoomTile key={x.room.id} item={x} compact />
          ))}
          <div className="fp-fixed fp-office" aria-hidden="true">
            {floor === 1 ? 'エントランス' : '執務エリア'}
          </div>
        </div>
      </div>
    </div>
  );
}

function RoomTile({ item, compact }: { item: FacilityItem; compact?: boolean }) {
  const { room, info, match } = item;
  return (
    <Link
      to={`/rooms/${room.id}`}
      className={`fp-room ${info.tone} ${match ? '' : 'dim'} ${compact ? 'compact' : ''}`}
      style={{ flexGrow: Math.max(room.area, 8) }}
      title={`${room.name}（定員${room.capacity}名）${info.label}・${info.sub}`}
      data-testid={`fp-room-${room.id}`}
    >
      <span className="fp-room-name">{room.name}</span>
      {!compact && <span className="fp-room-meta">定員{room.capacity}名・{room.area}㎡</span>}
      <span className="fp-room-state">
        <span className={`status-dot ${info.tone}`} aria-hidden="true" />
        {info.label}
      </span>
      {!compact && <span className="fp-room-sub">{info.sub}</span>}
    </Link>
  );
}
