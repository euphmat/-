import { CalendarCheck2, ChevronRight, DoorOpen, FilePlus2, Gauge, Hourglass, Megaphone, PlusCircle, Wrench } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChartCard } from '../../components/charts/ChartCard';
import { TYPE_COLOR, TYPE_INK, TYPE_ORDER } from '../../components/charts/palette';
import { SegmentedBar } from '../../components/charts/SegmentedBar';
import { TooltipRow } from '../../components/charts/Tooltip';
import { isBlocking, roomStateAt } from '../../domain/availability';
import { isOffDay } from '../../domain/holidays';
import { monthRange, typeBreakdown } from '../../domain/stats';
import { formatDateLong, formatDateTime, formatMonth, monthEnd, monthOf, nowMinutes, toDateStr } from '../../domain/time';
import { ROOM_TYPE_LABEL } from '../../domain/types';
import { useNow, useSortedSites, useUserMap } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';
import { PendingTable } from './PendingTable';

export default function AdminDashboard() {
  const rooms = useAppStore((s) => s.rooms);
  const reservations = useAppStore((s) => s.reservations);
  const index = useAppStore((s) => s.index);
  const settings = useAppStore((s) => s.settings);
  const logs = useAppStore((s) => s.logs);
  const sites = useSortedSites();
  const users = useUserMap();
  const now = useNow();
  const today = toDateStr(now);
  const nowMin = nowMinutes(now);
  const month = monthOf(today);

  const active = rooms.filter((r) => r.status === 'active');
  const todayList = index.reservationsOn(today).filter(isBlocking);
  const core = settings.coreEnd - settings.coreStart;
  const coreUsed = (list: typeof todayList) =>
    list.filter((r) => r.status === 'confirmed').reduce((s, r) => s + Math.max(0, Math.min(r.end, settings.coreEnd) - Math.max(r.start, settings.coreStart)), 0);
  const offDay = isOffDay(today);
  const utilToday = active.length && !offDay ? coreUsed(todayList) / (core * active.length) : 0;
  const pending = useMemo(
    () => reservations.filter((r) => r.status === 'pending').sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start),
    [reservations],
  );

  const siteRows = sites.map((site) => {
    const siteRooms = active.filter((r) => r.siteId === site.id);
    const ids = new Set(siteRooms.map((r) => r.id));
    const list = todayList.filter((r) => ids.has(r.roomId));
    const busy = siteRooms.filter((r) => roomStateAt(r, index, today, nowMin).state === 'busy').length;
    return {
      site,
      rooms: siteRooms.length,
      busy,
      count: list.length,
      util: siteRooms.length && !offDay ? coreUsed(list) / (core * siteRooms.length) : 0,
    };
  });

  const { from } = monthRange(month, today);
  const types = typeBreakdown(reservations, rooms, from, monthEnd(month));
  const typeRows = TYPE_ORDER.map((t) => types.find((x) => x.type === t)).filter((x) => x != null);
  const typeTotal = typeRows.reduce((s, x) => s + x.reservations, 0);

  return (
    <div className="page">
      <AdminHeader title="ダッシュボード" desc={`${formatDateLong(today)} 時点の全拠点の状況です。`} />

      <div className="stat-grid">
        <Kpi icon={<DoorOpen />} label="会議室数" value={active.length} unit="室" sub={`全${sites.length}拠点${rooms.length > active.length ? `（利用停止 ${rooms.length - active.length}室）` : ''}`} />
        <Kpi icon={<CalendarCheck2 />} label="本日の予約数" value={todayList.length} unit="件" sub="全拠点（承認待ちを含む）" />
        <Kpi icon={<Gauge />} label="本日の利用率" value={Math.round(utilToday * 100)} unit="%" sub={offDay ? '本日は休日です' : '予約ベース・コアタイム'} />
        <Kpi icon={<Hourglass />} label="未承認" value={pending.length} unit="件" sub="承認待ちの予約" tone={pending.length ? 'danger' : undefined} to="/admin/approvals" />
      </div>

      <div className="report-grid" style={{ marginTop: 16 }}>
        <section className="card" aria-labelledby="site-usage">
          <div className="card-header">
            <h2 className="card-title" id="site-usage">
              拠点別 利用状況
            </h2>
            <span className="card-sub">本日</span>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>拠点</th>
                  <th className="right">会議室数</th>
                  <th className="right">利用中</th>
                  <th className="right">本日の予約</th>
                  <th>利用率</th>
                </tr>
              </thead>
              <tbody>
                {siteRows.map((r) => (
                  <tr key={r.site.id}>
                    <td>
                      <Link to={`/calendar?site=${r.site.id}`} style={{ fontWeight: 600 }}>
                        {r.site.name}
                      </Link>
                    </td>
                    <td className="right num">{r.rooms}</td>
                    <td className="right num">{r.busy}</td>
                    <td className="right num">{r.count}件</td>
                    <td style={{ minWidth: 140 }}>
                      <div className="meter-row">
                        <span className="meter" aria-hidden="true">
                          <span style={{ width: `${Math.round(r.util * 100)}%` }} />
                        </span>
                        <span className="num">{Math.round(r.util * 100)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <ChartCard
          title={`会議室種別の予約件数（${formatMonth(month)}）`}
          sub={`今月の予約 合計 ${typeTotal.toLocaleString('ja-JP')}件（月末までの予約を含む）`}
          table={
            <table className="table table-compact">
              <thead>
                <tr>
                  <th>種別</th>
                  <th className="right">予約件数</th>
                  <th className="right">構成比</th>
                </tr>
              </thead>
              <tbody>
                {typeRows.map((t) => (
                  <tr key={t.type}>
                    <td>{ROOM_TYPE_LABEL[t.type]}</td>
                    <td className="right num">{t.reservations.toLocaleString('ja-JP')}件</td>
                    <td className="right num">{Math.round(t.share * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <SegmentedBar
            ariaLabel="会議室種別の予約件数の構成比"
            segments={typeRows.map((t) => ({
              key: t.type,
              label: ROOM_TYPE_LABEL[t.type],
              value: t.reservations,
              color: TYPE_COLOR[t.type],
              ink: TYPE_INK[t.type],
              tooltip: (
                <>
                  <div className="tt-title">{ROOM_TYPE_LABEL[t.type]}</div>
                  <TooltipRow color={TYPE_COLOR[t.type]} label="予約件数" value={`${t.reservations.toLocaleString('ja-JP')}件`} />
                  <TooltipRow label="構成比" value={`${Math.round(t.share * 100)}%`} />
                </>
              ),
            }))}
          />
        </ChartCard>
      </div>

      <section className="card" style={{ marginTop: 16 }} aria-labelledby="pending-title">
        <div className="card-header">
          <h2 className="card-title" id="pending-title">
            承認待ちの予約
            {pending.length > 0 && <span className="badge badge-warning">{pending.length}件</span>}
          </h2>
          <span className="spacer" />
          <Link to="/admin/approvals" className="link-btn">
            一覧を見る <ChevronRight />
          </Link>
        </div>
        {pending.length === 0 ? <div className="card-body muted text-sm">承認待ちの予約はありません。</div> : <PendingTable items={pending.slice(0, 5)} compact />}
      </section>

      <div className="report-grid" style={{ marginTop: 16 }}>
        <section className="card" aria-labelledby="quick-title">
          <div className="card-header">
            <h2 className="card-title" id="quick-title">
              よく使う操作
            </h2>
          </div>
          <div className="quick-actions">
            <Link to="/admin/rooms?new=1" className="quick-action">
              <PlusCircle aria-hidden="true" /> 会議室を追加
            </Link>
            <Link to="/admin/blocks" className="quick-action">
              <Wrench aria-hidden="true" /> 利用停止を設定
            </Link>
            <Link to="/admin/notices?new=1" className="quick-action">
              <Megaphone aria-hidden="true" /> お知らせを作成
            </Link>
            <Link to="/reports" className="quick-action">
              <FilePlus2 aria-hidden="true" /> 利用レポートを出力
            </Link>
          </div>
        </section>
        <section className="card" aria-labelledby="recent-logs">
          <div className="card-header">
            <h2 className="card-title" id="recent-logs">
              最近の操作
            </h2>
            <span className="spacer" />
            <Link to="/admin/logs" className="link-btn">
              操作ログ <ChevronRight />
            </Link>
          </div>
          <ul className="log-mini">
            {logs.slice(0, 6).map((l) => (
              <li key={l.id}>
                <span className="num muted text-xs nowrap">{formatDateTime(l.at)}</span>
                <span className="badge badge-neutral">{l.action}</span>
                <span className="truncate">{l.target}</span>
                <span className="muted text-xs nowrap">{users.get(l.userId)?.name}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, unit, sub, tone, to }: { icon: ReactNode; label: string; value: number; unit: string; sub: string; tone?: 'danger'; to?: string }) {
  const body = (
    <>
      <div className="stat-icon">{icon}</div>
      <div className="stat-main">
        <div className="kpi-label">{label}</div>
        <div className={`stat-value ${tone === 'danger' && value > 0 ? 'danger' : ''}`}>
          {value.toLocaleString('ja-JP')}
          <small>{unit}</small>
        </div>
        <div className="muted text-xs" style={{ marginTop: 4 }}>
          {sub}
        </div>
      </div>
    </>
  );
  return to ? (
    <Link to={to} className="card stat-tile stat-link" data-testid={`admin-kpi-${label}`}>
      {body}
    </Link>
  ) : (
    <div className="card stat-tile" data-testid={`admin-kpi-${label}`}>
      {body}
    </div>
  );
}
