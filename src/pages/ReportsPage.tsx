import { CalendarDays, Info, Printer } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Spinner } from '../components/ui/Spinner';
import { addMonthStr, formatDate, formatMonth, monthOf, toDateStr, type MonthStr } from '../domain/time';
import { useDocumentTitle, useNow, useSiteMap, useSortedSites } from '../store/hooks';
import { useSimulatedQuery } from '../store/network';
import { useAppStore } from '../store/store';
import { DepartmentsTab } from './reports/DepartmentsTab';
import { ExportTab } from './reports/ExportTab';
import { HoursTab } from './reports/HoursTab';
import { RoomsTab } from './reports/RoomsTab';
import { SummaryTab } from './reports/SummaryTab';
import { useReportData } from './reports/useReportData';

type Tab = 'summary' | 'rooms' | 'departments' | 'hours' | 'export';
const TABS: { key: Tab; label: string }[] = [
  { key: 'summary', label: '利用状況サマリー' },
  { key: 'rooms', label: '会議室別' },
  { key: 'departments', label: '部署別' },
  { key: 'hours', label: '時間帯別' },
  { key: 'export', label: 'レポート出力' },
];

export default function ReportsPage() {
  useDocumentTitle('利用状況（分析・レポート）');
  const [params, setParams] = useSearchParams();
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const reservations = useAppStore((s) => s.reservations);
  const now = useNow(60_000);
  const today = toDateStr(now);
  const thisMonth = monthOf(today);

  // 選択できる月: データのある最初の月〜今月
  const months = useMemo(() => {
    let first = thisMonth;
    for (const r of reservations) if (r.date < `${first}-01`) first = monthOf(r.date);
    const out: MonthStr[] = [];
    for (let m = thisMonth; m >= first && out.length < 24; m = addMonthStr(m, -1)) out.push(m);
    return out;
  }, [reservations, thisMonth]);

  const tabParam = params.get('tab') as Tab | null;
  const tab: Tab = tabParam && TABS.some((t) => t.key === tabParam) ? tabParam : 'summary';
  const siteParam = params.get('site');
  const site = siteParam && siteMap.has(siteParam) ? siteParam : 'all';
  const monthParam = params.get('month');
  const month = monthParam && months.includes(monthParam) ? monthParam : thisMonth;
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const latest = useReportData(site, month, today);
  // 拠点・月を切り替えたときは集計を待つ表示にする（最初の表示はすぐに出す）
  const query = useSimulatedQuery(latest, `${site}|${month}`, { initial: true });
  const data = query.value ?? latest;
  const loading = query.loading;
  const siteName = site === 'all' ? '全拠点' : (siteMap.get(site)?.name ?? '');
  const fileSuffix = `${site}_${month.replace('-', '')}`;

  const print = () => {
    if (tab !== 'summary') set({ tab: null });
    window.setTimeout(() => window.print(), 400);
  };

  return (
    <div className="page reports">
      <div className="page-header">
        <div>
          <h1 className="page-title">利用状況（分析・レポート）</h1>
        </div>
        <div className="page-actions no-print">
          <Link to="/calendar" className="btn btn-secondary">
            <CalendarDays /> カレンダーで見る
          </Link>
          <button type="button" className="btn btn-secondary" onClick={print}>
            <Printer /> 印刷
          </button>
        </div>
      </div>

      <div className="tabs report-tabs no-print" role="tablist" aria-label="レポートの種類">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" className="tab" aria-selected={tab === t.key} onClick={() => set({ tab: t.key === 'summary' ? null : t.key })}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="report-filters">
        <label className="cal-field">
          <span className="field-label">拠点</span>
          <select className="select" value={site} onChange={(e) => set({ site: e.target.value === 'all' ? null : e.target.value })} aria-label="拠点">
            <option value="all">全拠点</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="cal-field">
          <span className="field-label">対象月</span>
          <select className="select" value={month} onChange={(e) => set({ month: e.target.value === thisMonth ? null : e.target.value })} aria-label="対象月">
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
                {m === thisMonth ? '（今月）' : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="report-scope" aria-live="polite">
          {loading ? (
            <span className="row" style={{ gap: 8 }}>
              <Spinner size="md" /> 集計しています…
            </span>
          ) : (
            <>
              <Info aria-hidden="true" />
              <span>
                集計期間 {formatDate(data.from)} 〜 {formatDate(data.to)}
                {data.partial && '（今月は今日までの実績）'}・営業日 {data.cur.businessDays}日・{siteName} {data.rooms.length}室
                {data.partial && tab === 'summary' && (
                  <>
                    <br />
                    前月比は前月の同じ営業日数（{formatDate(data.prevFrom)} 〜 {formatDate(data.prevTo)}）と比較
                  </>
                )}
              </span>
            </>
          )}
        </div>
      </div>

      <div className={loading ? 'report-body is-stale' : 'report-body'} aria-busy={loading} inert={loading}>
        {tab === 'summary' && <SummaryTab data={data} onShowTab={(t) => set({ tab: t })} />}
        {tab === 'rooms' && <RoomsTab data={data} fileSuffix={fileSuffix} />}
        {tab === 'departments' && <DepartmentsTab data={data} fileSuffix={fileSuffix} />}
        {tab === 'hours' && <HoursTab data={data} />}
        {tab === 'export' && <ExportTab data={data} siteName={siteName} today={today} onPrint={print} />}
      </div>
    </div>
  );
}
