import { Check, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { approveWithToast } from '../../components/reservation/actions';
import { Button } from '../../components/ui/Button';
import { Empty } from '../../components/ui/Empty';
import { Pagination } from '../../components/ui/Pagination';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { toast } from '../../components/ui/toast';
import { formatDate, formatDateTime, formatRange } from '../../domain/time';
import { ROOM_TYPE_LABEL } from '../../domain/types';
import { useRoomLabel, useSortedSites, useUserMap } from '../../store/hooks';
import { useBusy } from '../../store/network';
import { saveRoom, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';
import { PendingTable } from './PendingTable';

type Tab = 'pending' | 'decided' | 'rules';
const PAGE = 30;

export default function AdminApprovals() {
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab') as Tab | null;
  const tab: Tab = tabParam === 'decided' || tabParam === 'rules' ? tabParam : 'pending';
  const reservations = useAppStore((s) => s.reservations);
  const pending = useMemo(
    () => reservations.filter((r) => r.status === 'pending').sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start),
    [reservations],
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectedIds = pending.filter((r) => selected.has(r.id)).map((r) => r.id);
  const [bulkBusy, setBulkBusy] = useState(false);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="page">
      <AdminHeader title="承認管理" />
      <div className="card">
        <div className="tabs" role="tablist" style={{ padding: '0 12px' }}>
          {(
            [
              ['pending', '承認待ち'],
              ['decided', '処理済み'],
              ['rules', '承認ルール'],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" role="tab" className="tab" aria-selected={tab === key} onClick={() => setParams(key === 'pending' ? {} : { tab: key }, { replace: true })}>
              {label}
              {key === 'pending' && <span className="count">{pending.length}</span>}
            </button>
          ))}
        </div>
        {tab === 'pending' &&
          (pending.length === 0 ? (
            <Empty icon={<ShieldCheck />} title="承認待ちの予約はありません" />
          ) : (
            <>
              <div className="bulk-bar">
                <span>{selectedIds.length ? `${selectedIds.length}件を選択中` : `${pending.length}件`}</span>
                <Button
                  className="btn btn-success btn-sm"
                  disabled={!selectedIds.length}
                  busy={bulkBusy}
                  busyLabel="承認しています…"
                  onClick={async () => {
                    setBulkBusy(true);
                    const ok = await approveWithToast(selectedIds);
                    setBulkBusy(false);
                    if (ok) setSelected(new Set());
                  }}
                >
                  <Check /> 選択した予約を承認
                </Button>
              </div>
              <PendingTable
                items={pending}
                selectable
                selected={selected}
                onToggle={toggle}
                onToggleAll={(on) => setSelected(on ? new Set(pending.map((r) => r.id)) : new Set())}
              />
            </>
          ))}
        {tab === 'decided' && <Decided />}
        {tab === 'rules' && <Rules />}
      </div>
    </div>
  );
}

function Decided() {
  const reservations = useAppStore((s) => s.reservations);
  const users = useUserMap();
  const roomLabel = useRoomLabel();
  const [page, setPage] = useState(1);
  const list = useMemo(
    () => reservations.filter((r) => r.decidedAt && (r.status === 'confirmed' || r.status === 'rejected')).sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? '')),
    [reservations],
  );
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE));
  const items = list.slice((page - 1) * PAGE, page * PAGE);
  if (!list.length) return <Empty title="処理済みの申請はありません" />;
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>処理日時</th>
              <th>結果</th>
              <th>利用日時</th>
              <th>会議室</th>
              <th>会議名</th>
              <th>申請者</th>
              <th>処理者</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id}>
                <td className="num nowrap">{formatDateTime(r.decidedAt!)}</td>
                <td>
                  <StatusBadge status={r.status} />
                  {r.rejectReason && <div className="muted text-xs">{r.rejectReason}</div>}
                </td>
                <td className="num nowrap">
                  {formatDate(r.date)} {formatRange(r.start, r.end)}
                </td>
                <td className="nowrap">{roomLabel(r.roomId)}</td>
                <td>{r.title}</td>
                <td className="nowrap">{users.get(r.organizerId)?.name}</td>
                <td className="nowrap">{users.get(r.decidedBy ?? '')?.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        <span>
          全{list.length.toLocaleString('ja-JP')}件中 {(page - 1) * PAGE + 1}〜{Math.min(page * PAGE, list.length)}件
        </span>
        <Pagination page={page} pageCount={pageCount} onChange={setPage} />
      </div>
    </>
  );
}

function Rules() {
  const rooms = useAppStore((s) => s.rooms);
  const sites = useSortedSites();
  const [busy, run] = useBusy();
  return (
    <div className="card-body stack" style={{ gap: 18 }}>
      <p className="muted text-sm" style={{ margin: 0 }}>
        承認が必要な会議室では、一般利用者の予約は管理者の承認後に確定します。
      </p>
      {sites.map((site) => {
        const list = rooms.filter((r) => r.siteId === site.id).sort((a, b) => a.order - b.order);
        if (!list.length) return null;
        return (
          <section key={site.id}>
            <h2 className="panel-section-title" style={{ marginTop: 0 }}>
              {site.name}
            </h2>
            <ul className="rule-rows">
              {list.map((room) => (
                <li key={room.id}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{room.name}</div>
                    <div className="muted text-xs">
                      {ROOM_TYPE_LABEL[room.type]}・定員{room.capacity}名
                    </div>
                  </div>
                  <label className="switch" aria-busy={busy === room.id}>
                    <input
                      type="checkbox"
                      checked={room.requiresApproval}
                      disabled={busy === room.id}
                      onChange={async (e) => {
                        const on = e.target.checked;
                        const res = await run(room.id, () => saveRoom({ ...room, requiresApproval: on }));
                        if (!res) return;
                        if (res.ok) toast.success(`${site.name} ${room.name}を「${on ? '承認が必要' : '承認不要'}」にしました`);
                        else toast.error('変更できませんでした', res.error);
                      }}
                      aria-label={`${room.name} の予約に承認を必要とする`}
                    />
                    <span className="switch-track" />
                    <span className="text-sm">{busy === room.id ? '保存中…' : room.requiresApproval ? '承認が必要' : '承認不要'}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
