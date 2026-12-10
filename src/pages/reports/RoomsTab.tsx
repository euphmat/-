import { ArrowDownUp, Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { BarList } from '../../components/charts/BarList';
import { ChartCard } from '../../components/charts/ChartCard';
import { TooltipRow } from '../../components/charts/Tooltip';
import { downloadCsv, toCsv } from '../../domain/csv';
import type { RoomStat } from '../../domain/stats';
import { ROOM_TYPE_LABEL } from '../../domain/types';
import { useSiteMap } from '../../store/hooks';
import { RoomTable } from './SummaryTab';
import { hours, pct, type ReportData } from './useReportData';

type SortKey = 'name' | 'capacity' | 'reservations' | 'usedMinutes' | 'utilization' | 'avgAttendees' | 'seatRate' | 'cancelled';

const COLUMNS: { key: SortKey; label: string; right?: boolean }[] = [
  { key: 'name', label: '会議室' },
  { key: 'capacity', label: '定員', right: true },
  { key: 'reservations', label: '予約件数', right: true },
  { key: 'usedMinutes', label: '利用時間', right: true },
  { key: 'utilization', label: '稼働率' },
  { key: 'avgAttendees', label: '平均利用人数', right: true },
  { key: 'seatRate', label: '定員充足率', right: true },
  { key: 'cancelled', label: 'キャンセル', right: true },
];

export function RoomsTab({ data, fileSuffix }: { data: ReportData; fileSuffix: string }) {
  const sites = useSiteMap();
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'utilization', desc: true });
  const multiSite = data.rooms.some((r) => r.siteId !== data.rooms[0]?.siteId);
  const siteLabel = (siteId: string) => (multiSite ? `${sites.get(siteId)?.name ?? ''} ` : '');
  const value = (r: RoomStat, key: SortKey): number | string => (key === 'name' ? `${r.room.siteId}-${r.room.order}` : key === 'capacity' ? r.room.capacity : r[key]);
  const rows = [...data.roomRows].sort((a, b) => {
    const va = value(a, sort.key);
    const vb = value(b, sort.key);
    const c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
    return sort.desc ? -c : c;
  });
  const ranked = [...data.roomRows].sort((a, b) => b.utilization - a.utilization);

  const exportCsv = () =>
    downloadCsv(
      `room-report_${fileSuffix}.csv`,
      toCsv(rows, [
        { header: '拠点', value: (r) => sites.get(r.room.siteId)?.name ?? '' },
        { header: '会議室', value: (r) => r.room.name },
        { header: '種別', value: (r) => ROOM_TYPE_LABEL[r.room.type] },
        { header: '定員', value: (r) => r.room.capacity },
        { header: '予約件数', value: (r) => r.reservations },
        { header: '利用時間(時間)', value: (r) => (r.usedMinutes / 60).toFixed(1) },
        { header: '稼働率(%)', value: (r) => (r.utilization * 100).toFixed(1) },
        { header: '平均利用人数', value: (r) => r.avgAttendees.toFixed(1) },
        { header: '定員充足率(%)', value: (r) => (r.seatRate * 100).toFixed(1) },
        { header: 'キャンセル件数', value: (r) => r.cancelled },
      ]),
    );

  return (
    <div className="stack" style={{ gap: 16 }}>
      <ChartCard title="会議室別 稼働率" sub="対象月のコアタイム稼働率（高い順）" table={<RoomTable rows={ranked} siteLabel={siteLabel} />}>
        <BarList
          items={ranked.map((r) => ({
            key: r.room.id,
            label: r.room.name,
            sub: multiSite ? sites.get(r.room.siteId)?.name : undefined,
            value: r.utilization * 100,
            tooltip: (
              <>
                <div className="tt-title">
                  {siteLabel(r.room.siteId)}
                  {r.room.name}
                </div>
                <TooltipRow label="稼働率" value={pct(r.utilization)} />
                <TooltipRow label="予約件数" value={`${r.reservations}件`} />
                <TooltipRow label="平均利用人数" value={`${r.avgAttendees.toFixed(1)}名 / 定員${r.room.capacity}名`} />
              </>
            ),
          }))}
          max={100}
          formatValue={(v) => `${v.toFixed(0)}%`}
          ariaLabel="会議室別の稼働率"
          labelWidth={multiSite ? 190 : 140}
        />
      </ChartCard>

      <section className="card" aria-labelledby="room-table-title">
        <div className="card-header">
          <h2 className="card-title" id="room-table-title">
            会議室別の集計
          </h2>
          <span className="spacer" />
          <button type="button" className="btn btn-secondary btn-sm no-print" onClick={exportCsv}>
            <Download /> CSV出力
          </button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    className={`sortable ${c.right ? 'right' : ''}`}
                    aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : 'none'}
                    onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : c.key !== 'name' }))}
                  >
                    <button type="button" className="th-btn">
                      {c.label}
                      <ArrowDownUp className="sort-icon" aria-hidden="true" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.room.id}>
                  <td>
                    {multiSite && <div className="muted text-xs">{sites.get(r.room.siteId)?.name}</div>}
                    <Link to={`/rooms/${r.room.id}`} style={{ fontWeight: 600 }}>
                      {r.room.name}
                    </Link>
                    <span className="muted text-xs" style={{ marginLeft: 6 }}>
                      {ROOM_TYPE_LABEL[r.room.type]}
                    </span>
                  </td>
                  <td className="right num">{r.room.capacity}名</td>
                  <td className="right num">{r.reservations}件</td>
                  <td className="right num">{hours(r.usedMinutes)}</td>
                  <td style={{ minWidth: 150 }}>
                    <div className="meter-row">
                      <span className="meter" aria-hidden="true">
                        <span style={{ width: `${Math.round(r.utilization * 100)}%` }} />
                      </span>
                      <span className="num">{pct(r.utilization)}</span>
                    </div>
                  </td>
                  <td className="right num">{r.avgAttendees.toFixed(1)}名</td>
                  <td className="right num">{pct(r.seatRate)}</td>
                  <td className="right num">{r.cancelled}件</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-footer muted text-xs">
          定員充足率 = 平均利用人数 ÷ 定員。低い会議室は、より小さな会議室への誘導や用途の見直しの参考になります。
        </div>
      </section>
    </div>
  );
}
