import { CalendarCheck2, Clock3, Gauge, Lightbulb, XCircle } from 'lucide-react';
import { BarList } from '../../components/charts/BarList';
import { ChartCard } from '../../components/charts/ChartCard';
import { LineChart } from '../../components/charts/LineChart';
import { TYPE_COLOR, TYPE_INK, TYPE_ORDER } from '../../components/charts/palette';
import { SegmentedBar } from '../../components/charts/SegmentedBar';
import { StatTile } from '../../components/charts/StatTile';
import { TooltipRow } from '../../components/charts/Tooltip';
import { ratioChange } from '../../domain/stats';
import { formatDateShort, formatMonth, minutesToTime } from '../../domain/time';
import { ROOM_TYPE_LABEL } from '../../domain/types';
import { useSiteMap } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { hours, pct, type ReportData } from './useReportData';

const WEEKDAY = ['日', '月', '火', '水', '木', '金', '土'];

export function SummaryTab({ data, onShowTab }: { data: ReportData; onShowTab: (tab: string) => void }) {
  const settings = useAppStore((s) => s.settings);
  const sites = useSiteMap();
  const { cur, prev, trend, roomRows, deptRows, types, heat } = data;
  const prevRange = `${formatDateShort(data.prevFrom, false)}〜${formatDateShort(data.prevTo, false)}`;
  const period = data.partial ? `前月比（${prevRange}）` : '前月比';
  const prevLabel = data.partial ? `前月の同期間 ${prevRange}` : '前月';

  const countChange = ratioChange(cur.reservations, prev.reservations);
  const utilDelta = (cur.utilization - prev.utilization) * 100;
  const cancelDelta = (cur.cancelRate - prev.cancelRate) * 100;
  const hoursDelta = cur.avgHoursPerRoomDay - prev.avgHoursPerRoomDay;
  const dir = (v: number, eps: number) => (v > eps ? 'up' : v < -eps ? 'down' : 'flat') as 'up' | 'down' | 'flat';
  const sign = (v: number, digits: number) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(digits)}`;

  const rankedRooms = [...roomRows].sort((a, b) => b.utilization - a.utilization);
  const topDepts = deptRows.filter((d) => d.usedMinutes > 0).slice(0, 5);
  const typeRows = TYPE_ORDER.map((t) => types.find((x) => x.type === t)).filter((x) => x != null);
  const typeTotal = typeRows.reduce((s, x) => s + x.reservations, 0);
  const core = `${minutesToTime(settings.coreStart)}〜${minutesToTime(settings.coreEnd)}`;

  // 分析のポイント（データから読み取れる事実のみ）
  let peak = { w: 0, h: 0, v: -1 };
  heat.values.forEach((row, wi) =>
    row.forEach((v, hi) => {
      if (v > peak.v) peak = { w: heat.weekdays[wi], h: heat.hours[hi], v };
    }),
  );
  const activeRooms = rankedRooms.filter((r) => r.room.status === 'active');
  const top = activeRooms[0];
  const low = activeRooms[activeRooms.length - 1];
  const siteLabel = (siteId: string) => (data.rooms.some((r) => r.siteId !== siteId) ? `${sites.get(siteId)?.name ?? ''} ` : '');

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="stat-grid">
        <StatTile
          testId="kpi-reservations"
          label="予約件数"
          icon={<CalendarCheck2 />}
          value={cur.reservations.toLocaleString('ja-JP')}
          unit="件"
          delta={
            countChange == null
              ? undefined
              : { text: `${sign(countChange * 100, 1)}%`, direction: dir(countChange, 0.0005), good: null, period }
          }
        />
        <StatTile
          testId="kpi-utilization"
          label={`平均稼働率（${core}）`}
          icon={<Gauge />}
          value={(cur.utilization * 100).toFixed(0)}
          unit="%"
          delta={{ text: `${sign(utilDelta, 1)}pt`, direction: dir(utilDelta, 0.05), good: Math.abs(utilDelta) < 0.05 ? null : utilDelta > 0, period }}
        />
        <StatTile
          testId="kpi-cancel"
          label="キャンセル率"
          icon={<XCircle />}
          value={(cur.cancelRate * 100).toFixed(1)}
          unit="%"
          delta={{ text: `${sign(cancelDelta, 1)}pt`, direction: dir(cancelDelta, 0.05), good: Math.abs(cancelDelta) < 0.05 ? null : cancelDelta < 0, period }}
        />
        <StatTile
          testId="kpi-hours"
          label="会議室あたりの平均利用時間"
          icon={<Clock3 />}
          value={cur.avgHoursPerRoomDay.toFixed(1)}
          unit="時間/日"
          delta={{ text: `${sign(hoursDelta, 1)}時間`, direction: dir(hoursDelta, 0.05), good: Math.abs(hoursDelta) < 0.05 ? null : hoursDelta > 0, period }}
        />
      </div>

      <div className="report-grid">
        <ChartCard
          title="稼働率の推移（直近6か月）"
          sub={`コアタイム（${core}）・営業日ベース${trend.some((t) => t.partial) ? '。白抜きの点は集計中の月' : ''}`}
          table={
            <table className="table table-compact">
              <thead>
                <tr>
                  <th>月</th>
                  <th className="right">稼働率</th>
                  <th className="right">予約件数</th>
                  <th className="right">利用時間</th>
                  <th className="right">キャンセル率</th>
                </tr>
              </thead>
              <tbody>
                {trend.map((t) => (
                  <tr key={t.month}>
                    <td>
                      {formatMonth(t.month)}
                      {t.partial && <span className="muted text-xs">（集計中）</span>}
                    </td>
                    <td className="right num">{pct(t.utilization)}</td>
                    <td className="right num">{t.reservations.toLocaleString('ja-JP')}件</td>
                    <td className="right num">{hours(t.usedMinutes)}</td>
                    <td className="right num">{pct(t.cancelRate, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <LineChart
            data={trend.map((t) => ({
              key: t.month,
              label: `${Number(t.month.slice(5))}月`,
              value: t.utilization * 100,
              partial: t.partial,
              tooltip: (
                <>
                  <div className="tt-title">
                    {formatMonth(t.month)}
                    {t.partial && '（集計中）'}
                  </div>
                  <TooltipRow label="稼働率" value={pct(t.utilization)} />
                  <TooltipRow label="予約件数" value={`${t.reservations.toLocaleString('ja-JP')}件`} />
                  <TooltipRow label="キャンセル率" value={pct(t.cancelRate, 1)} />
                </>
              ),
            }))}
            yMax={100}
            yTicks={[0, 20, 40, 60, 80, 100]}
            formatTick={(v) => `${v}%`}
            formatValue={(v) => `${v.toFixed(0)}%`}
            ariaLabel="稼働率の推移（直近6か月）"
          />
        </ChartCard>

        <ChartCard
          title="会議室別 稼働率（上位8室）"
          sub="対象月のコアタイム稼働率"
          actions={
            <button type="button" className="btn btn-ghost btn-sm no-print" onClick={() => onShowTab('rooms')}>
              すべて見る
            </button>
          }
          table={<RoomTable rows={rankedRooms} siteLabel={siteLabel} />}
        >
          <BarList
            items={rankedRooms.slice(0, 8).map((r) => ({
              key: r.room.id,
              label: r.room.name,
              sub: siteLabel(r.room.siteId).trim() || undefined,
              value: r.utilization * 100,
              tooltip: (
                <>
                  <div className="tt-title">
                    {siteLabel(r.room.siteId)}
                    {r.room.name}
                  </div>
                  <TooltipRow label="稼働率" value={pct(r.utilization)} />
                  <TooltipRow label="予約件数" value={`${r.reservations}件`} />
                  <TooltipRow label="利用時間" value={hours(r.usedMinutes)} />
                </>
              ),
            }))}
            max={100}
            formatValue={(v) => `${v.toFixed(0)}%`}
            ariaLabel="会議室別の稼働率"
            labelWidth={data.rooms.some((r) => r.siteId !== data.rooms[0]?.siteId) ? 170 : 130}
          />
        </ChartCard>

        <ChartCard
          title="会議室種別の予約件数"
          sub={`対象月の合計 ${typeTotal.toLocaleString('ja-JP')}件`}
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
                    <td className="right num">{pct(t.share)}</td>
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
                  <TooltipRow label="構成比" value={pct(t.share)} />
                </>
              ),
            }))}
          />
        </ChartCard>

        <ChartCard
          title="部署別 利用時間（上位5部署）"
          sub="予約者の所属部署で集計"
          actions={
            <button type="button" className="btn btn-ghost btn-sm no-print" onClick={() => onShowTab('departments')}>
              すべて見る
            </button>
          }
          table={
            <table className="table table-compact">
              <thead>
                <tr>
                  <th>部署</th>
                  <th className="right">利用時間</th>
                  <th className="right">予約件数</th>
                  <th className="right">構成比</th>
                </tr>
              </thead>
              <tbody>
                {deptRows.map((d) => (
                  <tr key={d.department.id}>
                    <td>{d.department.name}</td>
                    <td className="right num">{hours(d.usedMinutes)}</td>
                    <td className="right num">{d.reservations}件</td>
                    <td className="right num">{pct(d.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarList
            items={topDepts.map((d) => ({
              key: d.department.id,
              label: d.department.name,
              value: d.usedMinutes / 60,
              tooltip: (
                <>
                  <div className="tt-title">{d.department.name}</div>
                  <TooltipRow label="利用時間" value={hours(d.usedMinutes)} />
                  <TooltipRow label="予約件数" value={`${d.reservations}件`} />
                  <TooltipRow label="構成比" value={pct(d.share)} />
                </>
              ),
            }))}
            formatValue={(v) => `${v.toFixed(0)}時間`}
            ariaLabel="部署別の利用時間"
            labelWidth={120}
          />
        </ChartCard>
      </div>

      <section className="card" aria-labelledby="insights-title">
        <div className="card-header">
          <h2 className="card-title" id="insights-title">
            <Lightbulb aria-hidden="true" /> 分析のポイント
          </h2>
        </div>
        <ul className="insights">
          {top && (
            <li>
              稼働率が最も高い会議室は <strong>{siteLabel(top.room.siteId)}{top.room.name}</strong>（{pct(top.utilization)}・予約{top.reservations}件）です。
            </li>
          )}
          {low && low !== top && (
            <li>
              稼働率が最も低い会議室は <strong>{siteLabel(low.room.siteId)}{low.room.name}</strong>（{pct(low.utilization)}）です。
            </li>
          )}
          {peak.v > 0 && (
            <li>
              最も混み合う時間帯は <strong>{WEEKDAY[peak.w]}曜日の{peak.h}時台</strong>（稼働率 {pct(peak.v)}）です。
            </li>
          )}
          <li>
            キャンセル率は {pct(cur.cancelRate, 1)}（{prevLabel}：{pct(prev.cancelRate, 1)}）です。
          </li>
        </ul>
      </section>
    </div>
  );
}

export function RoomTable({ rows, siteLabel }: { rows: ReportData['roomRows']; siteLabel: (siteId: string) => string }) {
  return (
    <table className="table table-compact">
      <thead>
        <tr>
          <th>会議室</th>
          <th className="right">稼働率</th>
          <th className="right">予約件数</th>
          <th className="right">利用時間</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.room.id}>
            <td>
              {siteLabel(r.room.siteId)}
              {r.room.name}
            </td>
            <td className="right num">{pct(r.utilization)}</td>
            <td className="right num">{r.reservations}件</td>
            <td className="right num">{hours(r.usedMinutes)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
