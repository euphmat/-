import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { approveWithToast, rejectWithConfirm } from '../../components/reservation/actions';
import { ReservationModal } from '../../components/reservation/ReservationModal';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate, formatDateTime, formatRange } from '../../domain/time';
import type { Reservation } from '../../domain/types';
import { useDepartmentMap, useRoomLabel, useUserMap } from '../../store/hooks';

interface Props {
  items: Reservation[];
  /** 一括選択を有効にする */
  selectable?: boolean;
  selected?: Set<string>;
  onToggle?: (id: string) => void;
  onToggleAll?: (on: boolean) => void;
  compact?: boolean;
}

/** 承認待ちの予約テーブル（承認・却下ボタン付き） */
export function PendingTable({ items, selectable, selected, onToggle, onToggleAll, compact }: Props) {
  const users = useUserMap();
  const deps = useDepartmentMap();
  const roomLabel = useRoomLabel();
  const [openId, setOpenId] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const allOn = !!selected && items.length > 0 && items.every((r) => selected.has(r.id));
  return (
    <>
      <div className="table-wrap">
        <table className={`table ${compact ? 'table-compact' : ''}`}>
          <thead>
            <tr>
              {selectable && (
                <th style={{ width: 36 }}>
                  <input type="checkbox" checked={allOn} onChange={(e) => onToggleAll?.(e.target.checked)} aria-label="すべて選択" />
                </th>
              )}
              <th>申請日時</th>
              <th>利用日時</th>
              <th>会議室</th>
              <th>会議名</th>
              <th>申請者</th>
              <th>ステータス</th>
              <th className="right">操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => {
              const u = users.get(r.organizerId);
              return (
                <tr key={r.id} data-testid={`pending-${r.id}`}>
                  {selectable && (
                    <td>
                      <input type="checkbox" checked={selected?.has(r.id) ?? false} onChange={() => onToggle?.(r.id)} aria-label={`${r.title}を選択`} />
                    </td>
                  )}
                  <td className="num nowrap">{formatDateTime(r.createdAt)}</td>
                  <td className="num nowrap">
                    {formatDate(r.date)} {formatRange(r.start, r.end)}
                  </td>
                  <td className="nowrap">{roomLabel(r.roomId)}</td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => setOpenId(r.id)}>
                      {r.title}
                    </button>
                    <div className="muted text-xs">{r.attendees}名{r.external ? '・社外参加者あり' : ''}</div>
                  </td>
                  <td className="nowrap">
                    {u?.name ?? '—'}
                    <div className="muted text-xs">{deps.get(u?.departmentId ?? '')?.name}</div>
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="right nowrap">
                    <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                      <Button
                        className="btn btn-success btn-sm"
                        busy={approving === r.id}
                        busyLabel="承認中…"
                        disabled={!!approving}
                        onClick={async () => {
                          setApproving(r.id);
                          await approveWithToast([r.id]);
                          setApproving(null);
                        }}
                        data-testid={`approve-${r.id}`}
                      >
                        <Check /> 承認
                      </Button>
                      <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => void rejectWithConfirm(r)} disabled={approving === r.id}>
                        <X /> 却下
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ReservationModal id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
