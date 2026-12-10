import { CalendarArrowDown, CalendarPlus, Copy, Lock, Pencil, Repeat, ShieldCheck, Trash2, Users, Video, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { formatDate, formatDateTime, formatDuration, formatRange } from '../../domain/time';
import type { Reservation } from '../../domain/types';
import { isEditable, isPast } from '../../domain/validation';
import { useCurrentUser, useDepartmentMap, useNow, useRoomLabel, useRoomMap, useUserMap } from '../../store/hooks';
import { useState } from 'react';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { approveWithToast, cancelWithConfirm, downloadIcs, rejectWithConfirm } from './actions';
import { canManage, canSeeDetails } from './display';

interface Props {
  reservation: Reservation;
  /** 操作後に呼ばれる（モーダルを閉じるなど） */
  onDone?: () => void;
  compact?: boolean;
}

export function ReservationDetail({ reservation: r, onDone, compact }: Props) {
  const user = useCurrentUser();
  const users = useUserMap();
  const deps = useDepartmentMap();
  const rooms = useRoomMap();
  const roomLabel = useRoomLabel();
  const now = useNow();
  const navigate = useNavigate();
  const organizer = users.get(r.organizerId);
  const room = rooms.get(r.roomId);
  const visible = canSeeDetails(r, user);
  const manageable = canManage(r, user) && isEditable(r, now);
  const past = isPast(r, now);
  const [approving, setApproving] = useState(false);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row-wrap" style={{ gap: 8 }}>
        <StatusBadge status={r.status} past={past} />
        {r.seriesId && (
          <span className="badge badge-info">
            <Repeat /> 繰り返し予約
          </span>
        )}
        {r.isPrivate && (
          <span className="badge badge-neutral">
            <Lock /> 非公開
          </span>
        )}
        {r.online && (
          <span className="badge badge-info">
            <Video /> Teams会議
          </span>
        )}
        {r.external && (
          <span className="badge badge-warning">
            <Users /> 社外参加者あり
          </span>
        )}
      </div>

      {r.status === 'pending' && (
        <div className="alert alert-warning">
          <ShieldCheck />
          <div>
            <div className="alert-title">承認待ち</div>
            <div className="text-sm">管理者が承認すると予約が確定します。</div>
          </div>
        </div>
      )}
      {r.status === 'rejected' && r.rejectReason && (
        <div className="alert alert-danger">
          <X />
          <div>
            <div className="alert-title">却下理由</div>
            <div className="text-sm" style={{ whiteSpace: 'pre-line' }}>{r.rejectReason}</div>
          </div>
        </div>
      )}

      <dl className="dl">
        <dt>会議名</dt>
        <dd style={{ fontWeight: 700, fontSize: 15 }}>{visible ? r.title : '予約済み（非公開）'}</dd>
        <dt>利用日時</dt>
        <dd>
          {formatDate(r.date)} {formatRange(r.start, r.end)}
          <span className="muted">（{formatDuration(r.end - r.start)}）</span>
        </dd>
        <dt>会議室</dt>
        <dd>
          {room ? <Link to={`/rooms/${room.id}`}>{roomLabel(r.roomId)}</Link> : roomLabel(r.roomId)}
          {room && <span className="muted">（{room.floor}階・定員{room.capacity}名）</span>}
        </dd>
        <dt>予約者</dt>
        <dd>
          {organizer ? (
            <span className="row" style={{ gap: 8 }}>
              <Avatar user={organizer} size="sm" />
              {organizer.name}
              <span className="muted text-sm">{deps.get(organizer.departmentId)?.name}</span>
            </span>
          ) : (
            '—'
          )}
        </dd>
        {visible && (
          <>
            <dt>利用人数</dt>
            <dd>{r.attendees}名</dd>
            {r.participantIds && r.participantIds.length > 0 && (
              <>
                <dt>参加者</dt>
                <dd className="tag-list">
                  {r.participantIds.map((id) => (
                    <span className="tag" key={id}>
                      {users.get(id)?.name ?? '不明'}
                    </span>
                  ))}
                </dd>
              </>
            )}
            {r.purpose && (
              <>
                <dt>利用目的</dt>
                <dd>{r.purpose}</dd>
              </>
            )}
            {r.note && (
              <>
                <dt>備考</dt>
                <dd style={{ whiteSpace: 'pre-line' }}>{r.note}</dd>
              </>
            )}
          </>
        )}
        {r.status === 'cancelled' && (
          <>
            <dt>キャンセル</dt>
            <dd>
              {r.cancelledAt && formatDateTime(r.cancelledAt)}
              {r.cancelReason && <div className="muted text-sm">理由: {r.cancelReason}</div>}
            </dd>
          </>
        )}
        {!compact && (
          <>
            <dt>登録日時</dt>
            <dd className="muted">
              {formatDateTime(r.createdAt)}
              {r.updatedAt && `（最終更新 ${formatDateTime(r.updatedAt)}）`}
            </dd>
            {r.decidedAt && r.decidedBy && r.status !== 'pending' && (
              <>
                <dt>{r.status === 'rejected' ? '却下' : '承認'}</dt>
                <dd className="muted">
                  {users.get(r.decidedBy)?.name}（{formatDateTime(r.decidedAt)}）
                </dd>
              </>
            )}
          </>
        )}
      </dl>

      <div className="row-wrap" style={{ paddingTop: 4 }}>
        {user.role === 'admin' && r.status === 'pending' && (
          <>
            <Button
              className="btn btn-success btn-sm"
              busy={approving}
              busyLabel="承認しています…"
              onClick={async () => {
                setApproving(true);
                const ok = await approveWithToast([r.id]);
                setApproving(false);
                if (ok) onDone?.();
              }}
            >
              <ShieldCheck /> 承認する
            </Button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              disabled={approving}
              onClick={async () => {
                if (await rejectWithConfirm(r)) onDone?.();
              }}
            >
              <X /> 却下する
            </button>
          </>
        )}
        {manageable && (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(`/reservations/${r.id}/edit`)}>
              <Pencil /> 変更
            </button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={async () => {
                if (await cancelWithConfirm(r)) onDone?.();
              }}
            >
              <Trash2 /> キャンセル
            </button>
          </>
        )}
        {visible && (r.status === 'confirmed' || r.status === 'pending') && !past && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadIcs(r, roomLabel(r.roomId), organizer?.name ?? '')}>
            <CalendarArrowDown /> カレンダーに追加
          </button>
        )}
        {visible && canManage(r, user) && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => navigate(`/reserve?copy=${r.id}`)}
            title="同じ内容で別の日時を予約"
          >
            <Copy /> 複製して予約
          </button>
        )}
        {!visible && room && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(`/reserve?room=${room.id}&date=${r.date}`)}>
            <CalendarPlus /> この会議室の空きを見る
          </button>
        )}
      </div>
    </div>
  );
}
