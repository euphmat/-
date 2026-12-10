import { CalendarArrowDown, CalendarPlus, Copy, Download, EllipsisVertical, Lock, Pencil, Repeat, Search, Trash2, Users, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { cancelWithConfirm, downloadIcs } from '../components/reservation/actions';
import { canManage } from '../components/reservation/display';
import { ReservationModal } from '../components/reservation/ReservationModal';
import { Dropdown } from '../components/ui/Dropdown';
import { Empty } from '../components/ui/Empty';
import { StatusBadge } from '../components/ui/StatusBadge';
import { downloadCsv, toCsv } from '../domain/csv';
import { diffDays, formatDateLong, formatDuration, formatRange, monthOf, nowMinutes, toDateStr } from '../domain/time';
import { RESERVATION_STATUS_LABEL, type Reservation } from '../domain/types';
import { isEditable, isPast } from '../domain/validation';
import { useCurrentUser, useDocumentTitle, useNow, useRoomLabel } from '../store/hooks';
import { useAppStore } from '../store/store';

type Tab = 'upcoming' | 'pending' | 'past' | 'cancelled';
const TABS: { key: Tab; label: string }[] = [
  { key: 'upcoming', label: '今後の予約' },
  { key: 'pending', label: '承認待ち' },
  { key: 'past', label: '過去の予約' },
  { key: 'cancelled', label: 'キャンセル・却下' },
];
const PAGE = 40;

export function ReservationsPage() {
  useDocumentTitle('予約の確認・変更');
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'upcoming';
  const user = useCurrentUser();
  const reservations = useAppStore((s) => s.reservations);
  const roomLabel = useRoomLabel();
  const now = useNow();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [includeParticipating, setIncludeParticipating] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);

  const mine = useMemo(
    () => reservations.filter((r) => r.organizerId === user.id || (includeParticipating && r.participantIds?.includes(user.id))),
    [reservations, user.id, includeParticipating],
  );

  const buckets = useMemo(() => {
    const b: Record<Tab, Reservation[]> = { upcoming: [], pending: [], past: [], cancelled: [] };
    for (const r of mine) {
      if (r.status === 'cancelled' || r.status === 'rejected') b.cancelled.push(r);
      else if (isPast(r, now)) b.past.push(r);
      else {
        b.upcoming.push(r);
        if (r.status === 'pending') b.pending.push(r);
      }
    }
    b.past.reverse();
    b.cancelled.sort((a, c) => (c.cancelledAt ?? c.decidedAt ?? c.date).localeCompare(a.cancelledAt ?? a.decidedAt ?? a.date));
    return b;
  }, [mine, now]);

  const filtered = useMemo(() => {
    const nq = q.trim().toLowerCase();
    const list = buckets[tab] ?? [];
    if (!nq) return list;
    return list.filter((r) => `${r.title} ${roomLabel(r.roomId)} ${r.note ?? ''}`.toLowerCase().includes(nq));
  }, [buckets, tab, q, roomLabel]);

  const groups = useMemo(() => {
    const out: { date: string; items: Reservation[] }[] = [];
    for (const r of filtered.slice(0, limit)) {
      const last = out[out.length - 1];
      if (last && last.date === r.date) last.items.push(r);
      else out.push({ date: r.date, items: [r] });
    }
    return out;
  }, [filtered, limit]);

  const today = toDateStr(now);
  const monthMinutes = useMemo(
    () => mine.filter((r) => r.status === 'confirmed' && monthOf(r.date) === monthOf(today)).reduce((s, r) => s + (r.end - r.start), 0),
    [mine, today],
  );

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { header: '利用日', value: (r) => r.date },
      { header: '開始', value: (r) => formatRange(r.start, r.end).split('〜')[0] },
      { header: '終了', value: (r) => formatRange(r.start, r.end).split('〜')[1] },
      { header: '会議室', value: (r) => roomLabel(r.roomId) },
      { header: '会議名', value: (r) => r.title },
      { header: '人数', value: (r) => r.attendees },
      { header: '状態', value: (r) => RESERVATION_STATUS_LABEL[r.status] },
      { header: '備考', value: (r) => r.note ?? '' },
    ]);
    downloadCsv(`my-reservations_${tab}_${today}.csv`, csv);
  };

  const dayLabel = (d: string) => {
    const diff = diffDays(today, d);
    const rel = diff === 0 ? '今日' : diff === 1 ? '明日' : diff === -1 ? '昨日' : '';
    return { text: formatDateLong(d), rel };
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">予約の確認・変更</h1>
          <p className="page-desc">自分が予約した会議（参加予定を含む）を確認・変更・キャンセルできます。</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!filtered.length}>
            <Download /> CSV出力
          </button>
          <Link to="/search" className="btn btn-primary">
            <CalendarPlus /> 新しく予約する
          </Link>
        </div>
      </div>

      <div className="summary-cards">
        <div className="card kpi">
          <div className="kpi-label">今後の予約</div>
          <div className="kpi-value num">
            {buckets.upcoming.length}
            <small>件</small>
          </div>
        </div>
        <div className="card kpi">
          <div className="kpi-label">承認待ち</div>
          <div className={`kpi-value num ${buckets.pending.length ? 'danger' : ''}`}>
            {buckets.pending.length}
            <small>件</small>
          </div>
        </div>
        <div className="card kpi">
          <div className="kpi-label">今月の利用時間</div>
          <div className="kpi-value num">
            {(monthMinutes / 60).toFixed(1)}
            <small>時間</small>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="tabs" role="tablist" style={{ padding: '0 12px' }}>
          {TABS.map((t) => (
            <button
              type="button"
              key={t.key}
              role="tab"
              className="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                setParams({ tab: t.key }, { replace: true });
                setLimit(PAGE);
              }}
            >
              {t.label}
              <span className="count">{buckets[t.key].length}</span>
            </button>
          ))}
        </div>
        <div className="card-body">
          <div className="row-wrap" style={{ marginBottom: 14 }}>
            <div className="input-group" style={{ flex: 1, minWidth: 220, maxWidth: 380 }}>
              <Search />
              <input className="input" placeholder="会議名・会議室で絞り込み" value={q} onChange={(e) => setQ(e.target.value)} aria-label="会議名・会議室で絞り込み" />
            </div>
            <label className="switch">
              <input type="checkbox" checked={includeParticipating} onChange={(e) => setIncludeParticipating(e.target.checked)} />
              <span className="switch-track" />
              <span className="text-sm">参加予定の会議も表示</span>
            </label>
          </div>

          {groups.length === 0 ? (
            <Empty title={q ? '該当する予約がありません' : '予約はありません'}>
              {tab === 'upcoming' && (
                <Link to="/search" className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
                  会議室を探す
                </Link>
              )}
            </Empty>
          ) : (
            <div className="res-groups">
              {groups.map((g) => {
                const { text, rel } = dayLabel(g.date);
                return (
                  <section key={g.date} className="res-group">
                    <h2 className="res-group-title">
                      {text}
                      {rel && <span className="badge badge-info">{rel}</span>}
                    </h2>
                    <ul className="res-list">
                      {g.items.map((r) => (
                        <ReservationRow key={r.id} r={r} now={now} onOpen={() => setOpenId(r.id)} onEdit={() => navigate(`/reservations/${r.id}/edit`)} />
                      ))}
                    </ul>
                  </section>
                );
              })}
              {filtered.length > limit && (
                <button type="button" className="btn btn-secondary btn-block" onClick={() => setLimit((l) => l + PAGE)}>
                  さらに表示（残り {filtered.length - limit}件）
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <ReservationModal id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ReservationRow({ r, now, onOpen, onEdit }: { r: Reservation; now: Date; onOpen: () => void; onEdit: () => void }) {
  const user = useCurrentUser();
  const roomLabel = useRoomLabel();
  const users = useAppStore((s) => s.users);
  const navigate = useNavigate();
  const editable = canManage(r, user) && isEditable(r, now);
  const past = isPast(r, now);
  const ongoing = r.date === toDateStr(now) && r.start <= nowMinutes(now) && nowMinutes(now) < r.end && r.status === 'confirmed';
  const organizer = users.find((u) => u.id === r.organizerId);
  return (
    <li className={`res-row ${ongoing ? 'ongoing' : ''}`} data-testid={`my-res-${r.id}`}>
      <button type="button" className="res-row-main" onClick={onOpen}>
        <span className="res-time num">
          {formatRange(r.start, r.end)}
          <span className="muted text-xs">{formatDuration(r.end - r.start)}</span>
        </span>
        <span className="res-info">
          <span className="res-title">
            {r.title}
            {r.seriesId && <Repeat aria-label="繰り返し予約" />}
            {r.online && <Video aria-label="Teams会議" />}
            {r.isPrivate && <Lock aria-label="非公開" />}
          </span>
          <span className="res-sub">
            {roomLabel(r.roomId)}
            <span className="dot-sep" />
            <Users aria-hidden="true" /> {r.attendees}名
            {organizer && organizer.id !== user.id && (
              <>
                <span className="dot-sep" />
                予約者: {organizer.name}
              </>
            )}
          </span>
        </span>
        <span className="res-status">
          {ongoing ? <span className="badge badge-info">利用中</span> : <StatusBadge status={r.status} past={past} />}
        </span>
      </button>
      <div className="res-actions">
        {editable && (
          <button type="button" className="btn btn-secondary btn-sm hide-mobile" onClick={onEdit}>
            <Pencil /> 変更
          </button>
        )}
        <Dropdown
          width={200}
          trigger={(p) => (
            <button type="button" className="icon-btn icon-btn-sm" onClick={p.toggle} aria-label="その他の操作" aria-expanded={p['aria-expanded']} aria-haspopup="menu">
              <EllipsisVertical />
            </button>
          )}
        >
          {(close) => (
            <>
              {editable && (
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    close();
                    onEdit();
                  }}
                >
                  <Pencil /> 変更する
                </button>
              )}
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  close();
                  navigate(`/reserve?copy=${r.id}`);
                }}
              >
                <Copy /> 複製して予約
              </button>
              {(r.status === 'confirmed' || r.status === 'pending') && !past && (
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    close();
                    downloadIcs(r, roomLabel(r.roomId), organizer?.name ?? '');
                  }}
                >
                  <CalendarArrowDown /> カレンダーに追加
                </button>
              )}
              {editable && (
                <>
                  <div className="menu-sep" />
                  <button
                    type="button"
                    className="menu-item"
                    style={{ color: 'var(--c-danger-700)' }}
                    onClick={() => {
                      close();
                      void cancelWithConfirm(r);
                    }}
                  >
                    <Trash2 style={{ color: 'var(--c-danger-600)' }} /> キャンセルする
                  </button>
                </>
              )}
            </>
          )}
        </Dropdown>
      </div>
    </li>
  );
}
