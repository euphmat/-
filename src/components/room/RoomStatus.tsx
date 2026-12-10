import type { RoomStatusInfo, RoomTone } from './roomStatusInfo';

const BADGE: Record<RoomTone, string> = {
  free: 'badge-success',
  busy: 'badge-info',
  blocked: 'badge-neutral',
  closed: 'badge-neutral',
};

export function RoomStatusBadge({ info, withSub }: { info: RoomStatusInfo; withSub?: boolean }) {
  return (
    <span className={`badge room-status ${BADGE[info.tone]}`} title={info.sub}>
      <span className={`status-dot ${info.tone}`} aria-hidden="true" />
      {info.label}
      {withSub && <span className="room-status-sub">{info.sub}</span>}
    </span>
  );
}
