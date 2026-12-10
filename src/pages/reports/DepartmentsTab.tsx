import { Download } from 'lucide-react';
import { BarList } from '../../components/charts/BarList';
import { ChartCard } from '../../components/charts/ChartCard';
import { TooltipRow } from '../../components/charts/Tooltip';
import { downloadCsv, toCsv } from '../../domain/csv';
import { hours, pct, type ReportData } from './useReportData';

export function DepartmentsTab({ data, fileSuffix }: { data: ReportData; fileSuffix: string }) {
  const rows = data.deptRows;
  const exportCsv = () =>
    downloadCsv(
      `department-report_${fileSuffix}.csv`,
      toCsv(rows, [
        { header: '部署', value: (d) => d.department.name },
        { header: '予約件数', value: (d) => d.reservations },
        { header: '利用時間(時間)', value: (d) => (d.usedMinutes / 60).toFixed(1) },
        { header: '構成比(%)', value: (d) => (d.share * 100).toFixed(1) },
        { header: 'キャンセル件数', value: (d) => d.cancelled },
        { header: 'キャンセル率(%)', value: (d) => (d.cancelRate * 100).toFixed(1) },
      ]),
    );
  const table = (
    <table className="table">
      <thead>
        <tr>
          <th>部署</th>
          <th className="right">予約件数</th>
          <th className="right">利用時間</th>
          <th className="right">1件あたり</th>
          <th className="right">構成比</th>
          <th className="right">キャンセル率</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((d) => {
          const confirmed = Math.max(1, d.reservations);
          return (
            <tr key={d.department.id}>
              <td style={{ fontWeight: 600 }}>{d.department.name}</td>
              <td className="right num">{d.reservations}件</td>
              <td className="right num">{hours(d.usedMinutes)}</td>
              <td className="right num">{d.reservations ? `${(d.usedMinutes / confirmed / 60).toFixed(1)}時間` : '—'}</td>
              <td className="right num">{pct(d.share, 1)}</td>
              <td className="right num">{pct(d.cancelRate, 1)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  return (
    <div className="stack" style={{ gap: 16 }}>
      <ChartCard title="部署別 利用時間" sub="予約者の所属部署で集計（確定した予約のみ）" table={table}>
        <BarList
          items={rows.map((d) => ({
            key: d.department.id,
            label: d.department.name,
            value: d.usedMinutes / 60,
            tooltip: (
              <>
                <div className="tt-title">{d.department.name}</div>
                <TooltipRow label="利用時間" value={hours(d.usedMinutes)} />
                <TooltipRow label="予約件数" value={`${d.reservations}件`} />
                <TooltipRow label="構成比" value={pct(d.share, 1)} />
              </>
            ),
          }))}
          formatValue={(v) => `${v.toFixed(0)}時間`}
          ariaLabel="部署別の利用時間"
          labelWidth={130}
        />
      </ChartCard>
      <section className="card" aria-labelledby="dept-table-title">
        <div className="card-header">
          <h2 className="card-title" id="dept-table-title">
            部署別の集計
          </h2>
          <span className="spacer" />
          <button type="button" className="btn btn-secondary btn-sm no-print" onClick={exportCsv}>
            <Download /> CSV出力
          </button>
        </div>
        <div className="table-wrap">{table}</div>
      </section>
    </div>
  );
}
