import { Download, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar } from '../../components/ui/Avatar';
import { DatePicker } from '../../components/ui/DatePicker';
import { Empty } from '../../components/ui/Empty';
import { Pagination } from '../../components/ui/Pagination';
import { toast } from '../../components/ui/toast';
import { downloadCsv, toCsv } from '../../domain/csv';
import { addDays, formatDateTime, toDateStr } from '../../domain/time';
import type { LogAction } from '../../domain/types';
import { useNow, useUserMap } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

const PAGE = 50;

const GROUPS: Array<{ key: string; label: string; actions: LogAction[]; badge: string }> = [
  { key: 'reserve', label: '予約', actions: ['予約登録', '承認申請', '予約変更', '予約キャンセル'], badge: 'badge-info' },
  { key: 'approval', label: '承認', actions: ['承認', '却下'], badge: 'badge-success' },
  {
    key: 'master',
    label: 'マスタ・お知らせ',
    actions: ['会議室登録', '会議室更新', '会議室削除', '設備登録', '設備更新', '設備削除', '利用者登録', '利用者更新', 'お知らせ登録', 'お知らせ更新', 'お知らせ削除'],
    badge: 'badge-neutral',
  },
  { key: 'block', label: '利用停止', actions: ['利用停止設定', '利用停止解除'], badge: 'badge-warning' },
  { key: 'system', label: 'システム', actions: ['設定変更', 'データ初期化', 'データ取込'], badge: 'badge-danger' },
];
const BADGE = new Map(GROUPS.flatMap((g) => g.actions.map((a) => [a, g.badge] as const)));

export default function AdminLogs() {
  const logs = useAppStore((s) => s.logs);
  const users = useUserMap();
  const today = toDateStr(useNow());
  const initial = { q: '', group: 'all', userId: 'all', from: addDays(today, -30), to: today };
  const [f, setF] = useState(initial);
  const [page, setPage] = useState(1);
  const update = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, ...p }));
    setPage(1);
  };

  const actors = useMemo(() => {
    const ids = [...new Set(logs.map((l) => l.userId))];
    return ids.map((id) => users.get(id)).filter((u) => !!u).sort((a, b) => a.kana.localeCompare(b.kana, 'ja'));
  }, [logs, users]);

  const filtered = useMemo(() => {
    const kw = f.q.trim().toLowerCase();
    const group = GROUPS.find((g) => g.key === f.group);
    return logs.filter((l) => {
      const day = toDateStr(new Date(l.at));
      return (
        day >= f.from &&
        day <= f.to &&
        (!group || group.actions.includes(l.action)) &&
        (f.userId === 'all' || l.userId === f.userId) &&
        (!kw || `${l.action}${l.target}${l.detail ?? ''}`.toLowerCase().includes(kw))
      );
    });
  }, [logs, f]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pageCount);
  const items = filtered.slice((current - 1) * PAGE, current * PAGE);
  const isFiltered = JSON.stringify(f) !== JSON.stringify(initial);

  const exportCsv = () => {
    downloadCsv(
      `operation_logs_${f.from.replaceAll('-', '')}-${f.to.replaceAll('-', '')}.csv`,
      toCsv(filtered, [
        { header: '日時', value: (l) => formatDateTime(l.at) },
        { header: '実行者', value: (l) => users.get(l.userId)?.name ?? l.userId },
        { header: '操作', value: (l) => l.action },
        { header: '対象', value: (l) => l.target },
        { header: '詳細', value: (l) => l.detail ?? '' },
      ]),
    );
    toast.success('CSVをダウンロードしました', `${filtered.length.toLocaleString('ja-JP')}件`);
  };

  return (
    <div className="page">
      <AdminHeader
        title="操作ログ"
        desc="予約・承認・マスタ変更などの操作履歴です。最新1,000件まで保存されます。"
        actions={
          <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!filtered.length}>
            <Download /> CSV出力
          </button>
        }
      />
      <div className="card">
        <div className="admin-toolbar">
          <div className="field" style={{ flex: '1 1 200px' }}>
            <span className="field-label">キーワード</span>
            <div className="input-group">
              <Search />
              <input className="input" value={f.q} onChange={(e) => update({ q: e.target.value })} placeholder="対象・詳細" aria-label="キーワード" />
            </div>
          </div>
          <div className="field">
            <span className="field-label">操作の種類</span>
            <select className="select" value={f.group} onChange={(e) => update({ group: e.target.value })} aria-label="操作の種類">
              <option value="all">すべて</option>
              {GROUPS.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">実行者</span>
            <select className="select" value={f.userId} onChange={(e) => update({ userId: e.target.value })} aria-label="実行者">
              <option value="all">すべて</option>
              {actors.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">期間</span>
            <div className="row" style={{ gap: 6 }}>
              <DatePicker size="sm" value={f.from} max={today} onChange={(d) => update({ from: d, to: d > f.to ? d : f.to })} ariaLabel="期間の開始日" />
              <span>〜</span>
              <DatePicker size="sm" value={f.to} min={f.from} max={today} onChange={(d) => update({ to: d })} ariaLabel="期間の終了日" />
            </div>
          </div>
          {isFiltered && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginBottom: 2 }} onClick={() => update(initial)}>
              <RotateCcw /> 条件をクリア
            </button>
          )}
        </div>
        {filtered.length === 0 ? (
          <Empty title="条件に一致する操作ログがありません" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>日時</th>
                  <th>実行者</th>
                  <th>操作</th>
                  <th>対象</th>
                  <th>詳細</th>
                </tr>
              </thead>
              <tbody>
                {items.map((l) => {
                  const u = users.get(l.userId);
                  return (
                    <tr key={l.id}>
                      <td className="num nowrap">{formatDateTime(l.at)}</td>
                      <td className="nowrap">
                        {u ? (
                          <span className="row" style={{ gap: 8 }}>
                            <Avatar user={u} size="sm" />
                            {u.name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="nowrap">
                        <span className={`badge ${BADGE.get(l.action) ?? 'badge-neutral'}`}>{l.action}</span>
                      </td>
                      <td>{l.target}</td>
                      <td className="muted text-sm">{l.detail}</td>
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
    </div>
  );
}
