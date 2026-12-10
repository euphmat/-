import { CalendarClock, Database, Download, Gauge, HardDrive, Palette, RotateCcw, Save, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { Button } from '../../components/ui/Button';
import { confirmDialog } from '../../components/ui/confirm';
import { FieldError } from '../../components/ui/Field';
import { TimeSelect } from '../../components/ui/TimeSelect';
import { toast } from '../../components/ui/toast';
import { DEFAULT_SETTINGS } from '../../data/masters';
import { downloadBlob } from '../../domain/csv';
import { formatDate, formatDuration, toDateStr } from '../../domain/time';
import type { Settings } from '../../domain/types';
import { request, useBusy } from '../../store/network';
import { exportData, importData, resetDemoData, updateSettings, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

export default function AdminSettings() {
  const settings = useAppStore((s) => s.settings);
  const [draft, setDraft] = useState<Settings>(settings);
  const [error, setError] = useState<string>();
  const location = useLocation();
  const dirty = (Object.keys(settings) as Array<keyof Settings>).some((k) => settings[k] !== draft[k]);
  const patch = (p: Partial<Settings>) => setDraft((d) => ({ ...d, ...p }));

  useEffect(() => {
    if (location.hash === '#data') document.getElementById('data')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash]);

  const [busy, run] = useBusy();
  const save = async () => {
    const res = await run('save', () => updateSettings({ ...draft, orgName: draft.orgName.trim(), systemName: draft.systemName.trim() || DEFAULT_SETTINGS.systemName }));
    if (!res) return;
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(undefined);
    setDraft(res.value);
    toast.success('設定を保存しました');
  };

  return (
    <div className="page">
      <AdminHeader
        title="各種設定"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDraft(settings)} disabled={!dirty || !!busy}>
              <RotateCcw /> 元に戻す
            </button>
            <Button className="btn btn-primary" onClick={() => void save()} disabled={!dirty} busy={busy === 'save'} busyLabel="保存しています…" data-testid="save-settings">
              <Save /> 保存する
            </Button>
          </>
        }
      />
      {error && (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      <div className="settings-grid">
        <SettingsCard icon={<Palette />} title="表示">
          <Row label="組織名" help="空欄なら表示しない">
            <input className="input" value={draft.orgName} maxLength={30} onChange={(e) => patch({ orgName: e.target.value })} placeholder="例: 〇〇株式会社" aria-label="組織名" />
          </Row>
          <Row label="システム名">
            <input className="input" value={draft.systemName} maxLength={30} onChange={(e) => patch({ systemName: e.target.value })} aria-label="システム名" />
          </Row>
        </SettingsCard>

        <SettingsCard icon={<CalendarClock />} title="予約ルール" desc="一般利用者に適用（管理者は一部の制限なし）">
          <Row label="予約できる時間帯">
            <div className="time-range">
              <TimeSelect value={draft.openTime} onChange={(v) => patch({ openTime: v })} min={6 * 60} max={12 * 60} step={30} ariaLabel="予約開始時刻" />
              <span>〜</span>
              <TimeSelect value={draft.closeTime} onChange={(v) => patch({ closeTime: v })} min={15 * 60} max={24 * 60} step={30} ariaLabel="予約終了時刻" />
            </div>
          </Row>
          <Row label="時間の単位" help="開始・終了時刻の刻み">
            <div className="segmented" role="group" aria-label="時間の単位">
              {([15, 30] as const).map((m) => (
                <button key={m} type="button" aria-pressed={draft.slotMinutes === m} onClick={() => patch({ slotMinutes: m, defaultDuration: Math.max(m, Math.round(draft.defaultDuration / m) * m) })}>
                  {m}分
                </button>
              ))}
            </div>
          </Row>
          <Row label="既定の利用時間" help="予約画面を開いたときの長さ">
            <select className="select" value={draft.defaultDuration} onChange={(e) => patch({ defaultDuration: Number(e.target.value) })} aria-label="既定の利用時間">
              {[30, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {formatDuration(m)}
                </option>
              ))}
            </select>
          </Row>
          <Row label="1回の最大利用時間">
            <select className="select" value={draft.maxDurationMinutes} onChange={(e) => patch({ maxDurationMinutes: Number(e.target.value) })} aria-label="1回の最大利用時間">
              {[120, 180, 240, 360, 480, 600, 720].map((m) => (
                <option key={m} value={m}>
                  {formatDuration(m)}
                </option>
              ))}
            </select>
          </Row>
          <Row label="予約できる期間" help="今日から何日先まで">
            <select className="select" value={draft.maxAdvanceDays} onChange={(e) => patch({ maxAdvanceDays: Number(e.target.value) })} aria-label="予約できる期間">
              {[30, 60, 90, 180, 365].map((d) => (
                <option key={d} value={d}>
                  {d}日先まで
                </option>
              ))}
            </select>
          </Row>
          <Row label="土日・祝日の予約">
            <label className="switch">
              <input type="checkbox" checked={draft.allowWeekendHoliday} onChange={(e) => patch({ allowWeekendHoliday: e.target.checked })} />
              <span className="switch-track" />
              <span className="text-sm">{draft.allowWeekendHoliday ? '一般利用者も予約できる' : '管理者のみ予約できる'}</span>
            </label>
          </Row>
        </SettingsCard>

        <SettingsCard icon={<Gauge />} title="稼働率の集計" desc="この時間帯の平日を100%として計算">
          <Row label="基準の時間帯">
            <div className="time-range">
              <TimeSelect value={draft.coreStart} onChange={(v) => patch({ coreStart: v })} min={6 * 60} max={12 * 60} step={30} ariaLabel="基準の開始時刻" />
              <span>〜</span>
              <TimeSelect value={draft.coreEnd} onChange={(v) => patch({ coreEnd: v })} min={15 * 60} max={24 * 60} step={30} ariaLabel="基準の終了時刻" />
            </div>
          </Row>
          <p className="muted text-xs" style={{ margin: 0 }}>
            例：9:00〜18:00（9時間）のうち4時間30分使われた会議室は 50%
          </p>
        </SettingsCard>

        <DataCard />
      </div>
    </div>
  );
}

function SettingsCard({ icon, title, desc, children, id }: { icon: ReactNode; title: string; desc?: string; children: ReactNode; id?: string }) {
  return (
    <section className="card settings-card" id={id} aria-labelledby={`${id ?? title}-title`}>
      <div className="card-header bordered">
        <div>
          <h2 className="card-title" id={`${id ?? title}-title`}>
            {icon}
            {title}
          </h2>
          {desc && <p className="card-sub" style={{ marginTop: 4 }}>{desc}</p>}
        </div>
      </div>
      <div className="card-body settings-rows">{children}</div>
    </section>
  );
}

function Row({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <div className="settings-row">
      <div>
        <div className="settings-label">{label}</div>
        {help && <div className="muted text-xs">{help}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

function DataCard() {
  const storageMode = useAppStore((s) => s.storageMode);
  const reservationCount = useAppStore((s) => s.reservations.length);
  const roomCount = useAppStore((s) => s.rooms.length);
  const userCount = useAppStore((s) => s.users.length);
  const seededOn = useAppStore((s) => s.meta.seededOn);
  const lastError = useAppStore((s) => s.lastError);
  const [usage, setUsage] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [importError, setImportError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    navigator.storage
      ?.estimate?.()
      .then((e) => alive && setUsage(e.usage ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [reservationCount]);

  const doExport = () => {
    downloadBlob(`meeting-room-backup-${toDateStr(new Date()).replaceAll('-', '')}.json`, new Blob([exportData()], { type: 'application/json' }));
    toast.success('バックアップを書き出しました', `予約 ${reservationCount.toLocaleString('ja-JP')}件`);
  };

  const doImport = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    const res = await confirmDialog({
      title: 'バックアップを取り込みますか？',
      message: `「${file.name}」の内容で、今のデータ（予約・マスタ・設定）をすべて置き換えます。`,
      confirmLabel: '取り込む',
      danger: true,
    });
    if (!res.confirmed) return;
    setBusy(true);
    const r = await request(async () => importData(await file.text()));
    setBusy(false);
    if (r.ok) {
      setImportError(undefined);
      toast.success('データを取り込みました', `予約 ${r.value.reservations.toLocaleString('ja-JP')}件`);
    } else setImportError(r.error);
  };

  const doReset = async () => {
    const res = await confirmDialog({
      title: 'デモデータを初期状態に戻しますか？',
      message: '追加・変更した予約・マスタ・設定は消え、今日を基準にサンプルデータを作り直します。',
      confirmLabel: '初期化する',
      danger: true,
    });
    if (!res.confirmed) return;
    setBusy(true);
    await request(() => resetDemoData());
    setBusy(false);
    toast.success('デモデータを初期化しました');
  };

  return (
    <SettingsCard id="data" icon={<Database />} title="データ管理" desc="データはこのブラウザに保存しています">
      <div className="data-status">
        <HardDrive aria-hidden="true" />
        <div>
          <div style={{ fontWeight: 600 }}>{storageMode === 'indexeddb' ? 'このブラウザ（IndexedDB）に保存中' : '一時保存（ページを閉じると元に戻ります）'}</div>
          <div className="muted text-xs">
            予約 {reservationCount.toLocaleString('ja-JP')}件・会議室 {roomCount}室・利用者 {userCount}名
            {usage !== null && `・使用容量 約${(usage / 1024 / 1024).toFixed(1)}MB`}
            {seededOn && `・デモデータ作成日 ${formatDate(seededOn, false)}`}
          </div>
          {lastError && <FieldError message={`保存に失敗しました: ${lastError}`} />}
        </div>
      </div>
      <div className="data-actions">
        <div>
          <div className="settings-label">バックアップ</div>
          <div className="muted text-xs">すべてのデータを JSON ファイルで書き出し・取り込み</div>
        </div>
        <div className="row-wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={doExport} disabled={busy}>
            <Download /> 書き出す
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void doImport(e.target.files?.[0])} data-testid="import-input" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload /> 取り込む
          </button>
        </div>
      </div>
      {importError && <FieldError message={importError} />}
      <div className="data-actions">
        <div>
          <div className="settings-label">デモデータの初期化</div>
          <div className="muted text-xs">今日を基準にサンプルの予約・お知らせを作り直す</div>
        </div>
        <Button className="btn btn-danger-outline btn-sm" onClick={() => void doReset()} busy={busy} busyLabel="処理しています…" data-testid="reset-data">
          <RotateCcw /> 初期化する
        </Button>
      </div>
    </SettingsCard>
  );
}
