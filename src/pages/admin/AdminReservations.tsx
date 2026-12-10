import { Check, Download, Pencil, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { approveWithToast, cancelWithConfirm } from '../../components/reservation/actions';
import { ReservationModal } from '../../components/reservation/ReservationModal';
import { Button } from '../../components/ui/Button';
import { confirmDialog } from '../../components/ui/confirm';
import { DatePicker } from '../../components/ui/DatePicker';
import { Empty } from '../../components/ui/Empty';
import { Pagination } from '../../components/ui/Pagination';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { toast } from '../../components/ui/toast';
import { downloadCsv, toCsv } from '../../domain/csv';
import { addDays, formatDate, formatDateTime, formatRange, minutesToTime2, toDateStr } from '../../domain/time';
import { RESERVATION_STATUS_LABEL, type ReservationStatus } from '../../domain/types';
import { isEditable, isPast } from '../../domain/validation';
import { useDepartmentMap, useNow, useRoomLabel, useSortedSites, useUserMap } from '../../store/hooks';
import { request } from '../../store/network';
import { cancelReservation, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

const PAGE = 50;

export default function AdminReservations() {
  const reservations = useAppStore((s) => s.reservations);
  const rooms = useAppStore((s) => s.rooms);
  const sites = useSortedSites();
  const users = useUserMap();
  const deps = useDepartmentMap();
  const roomLabel = useRoomLabel();
  const navigate = useNavigate();
  const now = useNow();
  const today = toDateStr(now);

  const initial = { q: '', site: 'all', room: 'all', status: 'all' as 'all' | ReservationStatus, from: today, to: addDays(today, 30) };
  const [f, setF] = useState(initial);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const update = (patch: Partial<typeof f>) => {
    setF((x) => ({ ...x, ...patch }));
    setPage(1);
    setSelected(new Set());
  };

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const roomSite = new Map(rooms.map((r) => [r.id, r.siteId]));
    return reservations
      .filter(
        (r) =>
          r.date >= f.from &&
          r.date <= f.to &&
          (f.site === 'all' || roomSite.get(r.roomId) === f.site) &&
          (f.room === 'all' || r.roomId === f.room) &&
          (f.status === 'all' || r.status === f.status) &&
          (!q || `${r.title} ${users.get(r.organizerId)?.name ?? ''} ${users.get(r.organizerId)?.kana ?? ''} ${r.id}`.toLowerCase().includes(q)),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  }, [reservations, rooms, users, f]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pageCount);
  const items = filtered.slice((current - 1) * PAGE, current * PAGE);
  const selectedList = filtered.filter((r) => selected.has(r.id));
  const pendingSel = selectedList.filter((r) => r.status === 'pending');
  const cancellableSel = selectedList.filter((r) => (r.status === 'confirmed' || r.status === 'pending') && isEditable(r, now));
  const siteRooms = rooms.filter((r) => f.site === 'all' || r.siteId === f.site).sort((a, b) => a.siteId.localeCompare(b.siteId) || a.order - b.order);
  const allOnPage = items.length > 0 && items.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkCancel = async () => {
    const targets = cancellableSel;
    await confirmDialog({
      title: `${targets.length}件の予約をキャンセルしますか？`,
      message: '予約者に通知されます。元に戻せません。',
      confirmLabel: 'キャンセルする',
      cancelLabel: '戻る',
      busyLabel: 'キャンセルしています…',
      danger: true,
      input: { label: '理由（予約者に通知されます）', placeholder: '例: 設備点検のため', required: true },
      onConfirm: async ({ value }) => {
        const n = await request(() => targets.filter((r) => cancelReservation(r.id, 'single', value).ok).length);
        toast.success(`${n}件の予約をキャンセルしました`, '予約者に通知しました');
        setSelected(new Set());
      },
    });
  };
  const [approving, setApproving] = useState(false);

  const exportCsv = () => {
    downloadCsv(
      `reservations_${f.from.replaceAll('-', '')}-${f.to.replaceAll('-', '')}.csv`,
      toCsv(filtered, [
        { header: '予約ID', value: (r) => r.id },
        { header: '状態', value: (r) => RESERVATION_STATUS_LABEL[r.status] },
        { header: '利用日', value: (r) => r.date },
        { header: '開始', value: (r) => minutesToTime2(r.start) },
        { header: '終了', value: (r) => minutesToTime2(r.end) },
        { header: '会議室', value: (r) => roomLabel(r.roomId) },
        { header: '会議名', value: (r) => r.title },
        { header: '予約者', value: (r) => users.get(r.organizerId)?.name ?? '' },
        { header: '所属部署', value: (r) => deps.get(users.get(r.organizerId)?.departmentId ?? '')?.name ?? '' },
        { header: '利用人数', value: (r) => r.attendees },
        { header: '登録日時', value: (r) => formatDateTime(r.createdAt) },
      ]),
    );
    toast.success('CSVをダウンロードしました', `${filtered.length.toLocaleString('ja-JP')}件`);
  };

  return (
    <div className="page">
      <AdminHeader
        title="予約管理"
        actions={
          <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!filtered.length}>
            <Download /> CSV出力
          </button>
        }
      />
      <div className="card">
        <div className="admin-toolbar">
          <div className="field" style={{ flex: '1 1 220px' }}>
            <span className="field-label">キーワード</span>
            <div className="input-group">
              <Search />
              <input className="input" value={f.q} onChange={(e) => update({ q: e.target.value })} placeholder="会議名・予約者・予約ID" aria-label="キーワード" />
            </div>
          </div>
          <div className="field">
            <span className="field-label">拠点</span>
            <select className="select" value={f.site} onChange={(e) => update({ site: e.target.value, room: 'all' })} aria-label="拠点">
              <option value="all">すべて</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">会議室</span>
            <select className="select" value={f.room} onChange={(e) => update({ room: e.target.value })} aria-label="会議室">
              <option value="all">すべて</option>
              {siteRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {roomLabel(r.id)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">状態</span>
            <select className="select" value={f.status} onChange={(e) => update({ status: e.target.value as typeof f.status })} aria-label="状態">
              <option value="all">すべて</option>
              {(Object.keys(RESERVATION_STATUS_LABEL) as ReservationStatus[]).map((s) => (
                <option key={s} value={s}>
                  {RESERVATION_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">期間</span>
            <div className="row" style={{ gap: 6 }}>
              <DatePicker size="sm" value={f.from} onChange={(d) => update({ from: d, to: d > f.to ? d : f.to })} ariaLabel="期間の開始日" />
              <span>〜</span>
              <DatePicker size="sm" value={f.to} min={f.from} onChange={(d) => update({ to: d })} ariaLabel="期間の終了日" />
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => update(initial)} style={{ marginBottom: 2 }}>
            <RotateCcw /> 条件をクリア
          </button>
        </div>

        {selectedList.length > 0 && (
          <div className="bulk-bar">
            <span>{selectedList.length}件を選択中</span>
            <Button
              className="btn btn-success btn-sm"
              disabled={!pendingSel.length}
              busy={approving}
              busyLabel="承認しています…"
              onClick={async () => {
                setApproving(true);
                const ok = await approveWithToast(pendingSel.map((r) => r.id));
                setApproving(false);
                if (ok) setSelected(new Set());
              }}
            >
              <Check /> 承認（{pendingSel.length}件）
            </Button>
            <button type="button" className="btn btn-danger-outline btn-sm" disabled={!cancellableSel.length} onClick={() => void bulkCancel()}>
              <Trash2 /> キャンセル（{cancellableSel.length}件）
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>
              選択を解除
            </button>
          </div>
        )}

        {filtered.length === 0 ? (
          <Empty title="条件に合う予約はありません" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      checked={allOnPage}
                      onChange={(e) =>
                        setSelected((s) => {
                          const n = new Set(s);
                          for (const r of items) {
                            if (e.target.checked) n.add(r.id);
                            else n.delete(r.id);
                          }
                          return n;
                        })
                      }
                      aria-label="このページをすべて選択"
                    />
                  </th>
                  <th>利用日時</th>
                  <th>会議室</th>
                  <th>会議名</th>
                  <th>予約者</th>
                  <th className="right">人数</th>
                  <th>状態</th>
                  <th className="right">操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const u = users.get(r.organizerId);
                  const editable = (r.status === 'confirmed' || r.status === 'pending') && isEditable(r, now);
                  return (
                    <tr key={r.id}>
                      <td>
                        <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`${r.title}を選択`} />
                      </td>
                      <td className="num nowrap">
                        {formatDate(r.date)}
                        <div className="muted text-xs">{formatRange(r.start, r.end)}</div>
                      </td>
                      <td className="nowrap">{roomLabel(r.roomId)}</td>
                      <td>
                        <button type="button" className="link-btn" onClick={() => setOpenId(r.id)}>
                          {r.title}
                        </button>
                      </td>
                      <td className="nowrap">
                        {u?.name}
                        <div className="muted text-xs">{deps.get(u?.departmentId ?? '')?.name}</div>
                      </td>
                      <td className="right num">{r.attendees}名</td>
                      <td>
                        <StatusBadge status={r.status} past={isPast(r, now)} />
                      </td>
                      <td className="right nowrap">
                        {editable && (
                          <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                            <button type="button" className="icon-btn icon-btn-sm" onClick={() => navigate(`/reservations/${r.id}/edit`)} aria-label="変更" title="変更">
                              <Pencil />
                            </button>
                            <button type="button" className="icon-btn icon-btn-sm" onClick={() => void cancelWithConfirm(r)} aria-label="キャンセル" title="キャンセル">
                              <Trash2 />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">
          <span>
            {filtered.length ? `全${filtered.length.toLocaleString('ja-JP')}件中 ${(current - 1) * PAGE + 1}〜${Math.min(current * PAGE, filtered.length)}件` : '0件'}
          </span>
          <Pagination page={current} pageCount={pageCount} onChange={setPage} />
        </div>
      </div>
      <ReservationModal id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
