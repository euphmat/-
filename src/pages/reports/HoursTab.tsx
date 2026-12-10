import { ChartCard } from '../../components/charts/ChartCard';
import { ColumnChart } from '../../components/charts/ColumnChart';
import { Heatmap } from '../../components/charts/Heatmap';
import { TooltipRow } from '../../components/charts/Tooltip';
import { pct, type ReportData } from './useReportData';

const WEEKDAY = ['日', '月', '火', '水', '木', '金', '土'];

export function HoursTab({ data }: { data: ReportData }) {
  const { heat } = data;
  const rows = heat.weekdays.map((w) => `${WEEKDAY[w]}`);
  const cols = heat.hours.map((h) => `${h}`);
  const peakIdx = heat.hourly.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const heatTable = (
    <table className="table table-compact">
      <thead>
        <tr>
          <th>曜日</th>
          {heat.hours.map((h) => (
            <th key={h} className="right">
              {h}時
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {heat.values.map((row, wi) => (
          <tr key={heat.weekdays[wi]}>
            <td>{WEEKDAY[heat.weekdays[wi]]}</td>
            {row.map((v, hi) => (
              <td key={heat.hours[hi]} className="right num">
                {pct(v)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <div className="stack" style={{ gap: 16 }}>
      <ChartCard title="曜日 × 時間帯の稼働率" sub="対象月の営業日（平日）。色が濃いほど混み合っています" table={heatTable}>
        <Heatmap
          rows={rows}
          cols={cols}
          values={heat.values}
          formatValue={(v) => pct(v)}
          describe={(r, c) => `${r}曜日 ${c}時台`}
          ariaLabel="曜日と時間帯ごとの稼働率"
        />
      </ChartCard>
      <ChartCard
        title="時間帯別の平均稼働率"
        sub="平日の平均"
        table={
          <table className="table table-compact">
            <thead>
              <tr>
                <th>時間帯</th>
                <th className="right">平均稼働率</th>
              </tr>
            </thead>
            <tbody>
              {heat.hours.map((h, i) => (
                <tr key={h}>
                  <td>{h}時台</td>
                  <td className="right num">{pct(heat.hourly[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <ColumnChart
          data={heat.hours.map((h, i) => ({
            key: String(h),
            label: `${h}時`,
            value: heat.hourly[i] * 100,
            tooltip: (
              <>
                <div className="tt-title">{h}時台</div>
                <TooltipRow label="平均稼働率" value={pct(heat.hourly[i])} />
              </>
            ),
          }))}
          yMax={100}
          yTicks={[0, 25, 50, 75, 100]}
          formatTick={(v) => `${v}%`}
          formatValue={(v) => `${v.toFixed(0)}%`}
          labelKeys={heat.hours.length ? [String(heat.hours[peakIdx])] : []}
          ariaLabel="時間帯別の平均稼働率"
        />
      </ChartCard>
    </div>
  );
}
