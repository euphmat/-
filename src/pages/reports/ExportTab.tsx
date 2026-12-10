import { CalendarRange, FileSpreadsheet, Lock, Printer } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { toast } from '../../components/ui/toast';
import { downloadCsv, toCsv } from '../../domain/csv';
import { departmentStats, hourlyHeatmap, monthlyTrend, roomStats } from '../../domain/stats';
import { dayOfWeek, formatDate, formatDateTime, minutesToTime2, monthOf, WEEKDAYS_JA } from '../../domain/time';
import { RESERVATION_STATUS_LABEL, ROOM_TYPE_LABEL } from '../../domain/types';
import { useDepartmentMap, useIsAdmin, useRoomMap, useSiteMap, useUserMap } from '../../store/hooks';
import { useBusy } from '../../store/network';
import { useAppStore } from '../../store/store';
import type { ReportData } from './useReportData';

interface Props {
  data: ReportData;
  siteName: string;
  today: string;
  onPrint: () => void;
}

export function ExportTab({ data, siteName, today, onPrint }: Props) {
  const isAdmin = useIsAdmin();
  const reservations = useAppStore((s) => s.reservations);
  const users = useAppStore((s) => s.users);
  const departments = useAppStore((s) => s.departments);
  const settings = useAppStore((s) => s.settings);
  const rooms = useRoomMap();
  const sites = useSiteMap();
  const userMap = useUserMap();
  const deps = useDepartmentMap();
  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [busy, run] = useBusy();
  const [range, setRange] = useState({ from: data.from, to: data.to });
  const from = mode === 'month' ? data.from : range.from;
  const to = mode === 'month' ? data.to : range.to;
  const valid = from <= to;
  const roomIds = new Set(data.rooms.map((r) => r.id));
  const inRange = reservations.filter((r) => r.date >= from && r.date <= to && roomIds.has(r.roomId));
  const suffix = `${from.replaceAll('-', '')}-${to.replaceAll('-', '')}`;
  const roomLabel = (id: string) => {
    const room = rooms.get(id);
    return room ? `${sites.get(room.siteId)?.name ?? ''} ${room.name}` : '';
  };

  const done = (name: string, count: number) => toast.success(`${name}をダウンロードしました`, `${count.toLocaleString('ja-JP')}行`);

  const reports = [
    {
      key: 'detail',
      title: '予約一覧（明細）',
      desc: '期間内のすべての予約（キャンセル・却下を含む）',
      note: `${inRange.length.toLocaleString('ja-JP')}件`,
      adminOnly: true,
      run: () => {
        const rows = [...inRange].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
        downloadCsv(
          `reservations_${suffix}.csv`,
          toCsv(rows, [
            { header: '予約ID', value: (r) => r.id },
            { header: '状態', value: (r) => RESERVATION_STATUS_LABEL[r.status] },
            { header: '利用日', value: (r) => r.date },
            { header: '曜日', value: (r) => WEEKDAYS_JA[dayOfWeek(r.date)] },
            { header: '開始', value: (r) => minutesToTime2(r.start) },
            { header: '終了', value: (r) => minutesToTime2(r.end) },
            { header: '利用時間(分)', value: (r) => r.end - r.start },
            { header: '会議室', value: (r) => roomLabel(r.roomId) },
            { header: '会議名', value: (r) => r.title },
            { header: '予約者', value: (r) => userMap.get(r.organizerId)?.name ?? '' },
            { header: '所属部署', value: (r) => deps.get(userMap.get(r.organizerId)?.departmentId ?? '')?.name ?? '' },
            { header: '利用人数', value: (r) => r.attendees },
            { header: '利用目的', value: (r) => r.purpose ?? '' },
            { header: '社外参加者', value: (r) => (r.external ? 'あり' : '') },
            { header: 'Teams', value: (r) => (r.online ? '利用' : '') },
            { header: '登録日時', value: (r) => formatDateTime(r.createdAt) },
            { header: 'キャンセル日時', value: (r) => (r.cancelledAt ? formatDateTime(r.cancelledAt) : '') },
            { header: 'キャンセル理由', value: (r) => r.cancelReason ?? '' },
          ]),
        );
        done('予約一覧', rows.length);
      },
    },
    {
      key: 'rooms',
      title: '会議室別集計',
      desc: '会議室ごとの予約件数・利用時間・稼働率・平均利用人数・定員充足率',
      run: () => {
        const rows = roomStats(reservations, data.rooms, from, to, settings);
        downloadCsv(
          `room-report_${suffix}.csv`,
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
        done('会議室別集計', rows.length);
      },
    },
    {
      key: 'departments',
      title: '部署別集計',
      desc: '部署ごとの予約件数・利用時間・構成比・キャンセル率',
      run: () => {
        const rows = departmentStats(reservations, data.rooms, users, departments, from, to);
        downloadCsv(
          `department-report_${suffix}.csv`,
          toCsv(rows, [
            { header: '部署', value: (d) => d.department.name },
            { header: '予約件数', value: (d) => d.reservations },
            { header: '利用時間(時間)', value: (d) => (d.usedMinutes / 60).toFixed(1) },
            { header: '構成比(%)', value: (d) => (d.share * 100).toFixed(1) },
            { header: 'キャンセル件数', value: (d) => d.cancelled },
            { header: 'キャンセル率(%)', value: (d) => (d.cancelRate * 100).toFixed(1) },
          ]),
        );
        done('部署別集計', rows.length);
      },
    },
    {
      key: 'hours',
      title: '時間帯別稼働率',
      desc: '平日の曜日 × 時間帯ごとの稼働率',
      run: () => {
        const heat = hourlyHeatmap(reservations, data.rooms, from, to, settings);
        const rows = heat.weekdays.map((w, wi) => ({ w, values: heat.values[wi] }));
        downloadCsv(
          `hourly-report_${suffix}.csv`,
          toCsv(rows, [
            { header: '曜日', value: (r) => WEEKDAYS_JA[r.w] },
            ...heat.hours.map((h, hi) => ({ header: `${h}時台(%)`, value: (r: (typeof rows)[number]) => (r.values[hi] * 100).toFixed(1) })),
          ]),
        );
        done('時間帯別稼働率', rows.length);
      },
    },
    {
      key: 'monthly',
      title: '月次推移（直近12か月）',
      desc: '月ごとの予約件数・利用時間・稼働率・キャンセル率（対象月までの12か月分）',
      run: () => {
        const rows = monthlyTrend(reservations, data.rooms, monthOf(data.to), 12, settings, today);
        downloadCsv(
          `monthly-report_${monthOf(data.to).replace('-', '')}.csv`,
          toCsv(rows, [
            { header: '月', value: (r) => r.month },
            { header: '集計期間', value: (r) => `${r.from}〜${r.to}` },
            { header: '営業日数', value: (r) => r.businessDays },
            { header: '予約件数', value: (r) => r.reservations },
            { header: '利用時間(時間)', value: (r) => (r.usedMinutes / 60).toFixed(1) },
            { header: '稼働率(%)', value: (r) => (r.utilization * 100).toFixed(1) },
            { header: 'キャンセル率(%)', value: (r) => (r.cancelRate * 100).toFixed(1) },
          ]),
        );
        done('月次推移', rows.length);
      },
    },
  ];

  return (
    <div className="stack" style={{ gap: 16 }}>
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <CalendarRange aria-hidden="true" /> 出力する期間
          </h2>
        </div>
        <div className="card-body stack" style={{ gap: 12 }}>
          <div className="row-wrap" style={{ gap: 16 }}>
            <label className="radio">
              <input type="radio" name="export-mode" checked={mode === 'month'} onChange={() => setMode('month')} />
              対象月（{formatDate(data.from)} 〜 {formatDate(data.to)}）
            </label>
            <label className="radio">
              <input type="radio" name="export-mode" checked={mode === 'range'} onChange={() => setMode('range')} />
              期間を指定
            </label>
          </div>
          {mode === 'range' && (
            <div className="row-wrap" style={{ gap: 8 }}>
              <DatePicker value={range.from} onChange={(d) => setRange((r) => ({ ...r, from: d }))} ariaLabel="開始日" />
              <span>〜</span>
              <DatePicker value={range.to} onChange={(d) => setRange((r) => ({ ...r, to: d }))} ariaLabel="終了日" min={range.from} />
              {!valid && <span className="field-error">終了日は開始日以降を指定してください</span>}
            </div>
          )}
          <p className="muted text-sm" style={{ margin: 0 }}>
            対象：{siteName}（{data.rooms.length}室）・CSV は Excel でそのまま開けます
          </p>
        </div>
      </section>

      <section className="card" aria-label="レポートの種類">
        <ul className="report-list">
          {reports.map((r) => {
            const locked = r.adminOnly && !isAdmin;
            return (
              <li key={r.key}>
                <span className="report-icon">
                  <FileSpreadsheet aria-hidden="true" />
                </span>
                <div className="report-info">
                  <div className="report-title">
                    {r.title}
                    {r.note && <span className="muted text-sm">（{r.note}）</span>}
                    {r.adminOnly && <span className="badge badge-neutral">管理者のみ</span>}
                  </div>
                  <div className="muted text-sm">{r.desc}</div>
                </div>
                <Button
                  className="btn btn-secondary btn-sm"
                  disabled={locked || !valid || (!!busy && busy !== r.key)}
                  busy={busy === r.key}
                  busyLabel="作成中…"
                  onClick={() => void run(r.key, r.run, 'read')}
                  data-testid={`export-${r.key}`}
                  title={locked ? '管理者のみ出力できます' : undefined}
                >
                  {locked ? <Lock /> : <FileSpreadsheet />} CSV出力
                </Button>
              </li>
            );
          })}
          <li>
            <span className="report-icon">
              <Printer aria-hidden="true" />
            </span>
            <div className="report-info">
              <div className="report-title">利用状況サマリー（印刷・PDF）</div>
              <div className="muted text-sm">印刷画面で「PDFに保存」を選ぶと PDF になります</div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onPrint}>
              <Printer /> 印刷
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
}
