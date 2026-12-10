import { CalendarOff, CircleAlert, Lock, Unlock } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { confirmDialog } from '../../components/ui/confirm';
import { DatePicker } from '../../components/ui/DatePicker';
import { Empty } from '../../components/ui/Empty';
import { Field, FieldError } from '../../components/ui/Field';
import { TimeSelect } from '../../components/ui/TimeSelect';
import { toast } from '../../components/ui/toast';
import { isOffDay } from '../../domain/holidays';
import { addDays, diffDays, eachDay, formatDate, formatDateTime, formatRange, nowMinutes, toDateStr } from '../../domain/time';
import type { Block } from '../../domain/types';
import { useNow, useRoomLabel, useSortedSites, useUserMap } from '../../store/hooks';
import { request, useBusy } from '../../store/network';
import { addBlocks, deleteBlocks, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

const REASONS = ['定期メンテナンス', '設備工事', '内装工事', '空調設備点検', '清掃・ワックスがけ', '社内行事で使用'];
const MAX_DAYS = 92;

interface Group {
  key: string;
  reason: string;
  roomIds: string[];
  dates: string[];
  start: number;
  end: number;
  createdBy: string;
  createdAt: string;
  blocks: Block[];
}

export default function AdminBlocks() {
  const blocks = useAppStore((s) => s.blocks);
  const reservations = useAppStore((s) => s.reservations);
  const rooms = useAppStore((s) => s.rooms);
  const settings = useAppStore((s) => s.settings);
  const sites = useSortedSites();
  const users = useUserMap();
  const roomLabel = useRoomLabel();
  const now = useNow();
  const today = toDateStr(now);
  const nowMin = nowMinutes(now);

  // ---- 入力フォーム ----
  const [siteId, setSiteId] = useState(sites[0]?.id ?? '');
  const [roomIds, setRoomIds] = useState<string[]>([]);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [skipOff, setSkipOff] = useState(true);
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState(settings.openTime);
  const [end, setEnd] = useState(settings.closeTime);
  const [reason, setReason] = useState('');
  const [cancelConflicts, setCancelConflicts] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const siteRooms = useMemo(() => rooms.filter((r) => r.siteId === siteId).sort((a, b) => a.order - b.order), [rooms, siteId]);
  const s = allDay ? settings.openTime : start;
  const e = allDay ? settings.closeTime : end;
  const dates = useMemo(() => {
    if (to < from || diffDays(from, to) >= MAX_DAYS) return [];
    return eachDay(from, to).filter((d) => !skipOff || !isOffDay(d));
  }, [from, to, skipOff]);

  const conflicts = useMemo(() => {
    if (!roomIds.length || !dates.length || e <= s) return [];
    const ds = new Set(dates);
    const rs = new Set(roomIds);
    return reservations
      .filter(
        (r) =>
          (r.status === 'confirmed' || r.status === 'pending') &&
          rs.has(r.roomId) &&
          ds.has(r.date) &&
          r.start < e &&
          s < r.end &&
          // 既に終わった予約は対象外
          (r.date > today || r.end > nowMin),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  }, [reservations, roomIds, dates, s, e, today, nowMin]);

  const toggleRoom = (id: string) => setRoomIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const allSelected = siteRooms.length > 0 && siteRooms.every((r) => roomIds.includes(r.id));

  const [busy, run] = useBusy();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const errs: Record<string, string> = {};
    if (!roomIds.length) errs.rooms = '対象の会議室を選択してください';
    if (to < from) errs.dates = '終了日は開始日以降にしてください';
    else if (diffDays(from, to) >= MAX_DAYS) errs.dates = `期間は${MAX_DAYS}日以内で指定してください`;
    else if (!dates.length) errs.dates = '対象の日がありません（「土日・祝日を除く」を確認）';
    if (e <= s) errs.time = '終了時刻は開始時刻より後にしてください';
    if (!reason.trim()) errs.reason = '理由を入力してください';
    if (conflicts.length && !cancelConflicts) errs.conflicts = '重なる予約をキャンセルする場合はチェックを入れてください';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const res = await run('submit', () => addBlocks({ roomIds, dates, start: s, end: e, reason: reason.trim(), cancelConflicts }));
    if (!res) return;
    if (!res.ok) {
      setErrors({ form: res.error });
      return;
    }
    toast.success(
      '利用停止を設定しました',
      `${roomIds.length}室・${dates.length}日${res.value.cancelled ? `・予約${res.value.cancelled}件をキャンセル（予約者に通知）` : ''}`,
    );
    setRoomIds([]);
    setReason('');
    setCancelConflicts(false);
    setTab('upcoming');
  };

  // ---- 設定済み一覧 ----
  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const b of blocks) {
      const key = b.groupId ?? b.id;
      let g = map.get(key);
      if (!g) {
        g = { key, reason: b.reason, roomIds: [], dates: [], start: b.start, end: b.end, createdBy: b.createdBy, createdAt: b.createdAt, blocks: [] };
        map.set(key, g);
      }
      g.blocks.push(b);
      if (!g.roomIds.includes(b.roomId)) g.roomIds.push(b.roomId);
      if (!g.dates.includes(b.date)) g.dates.push(b.date);
    }
    const all = [...map.values()].map((g) => ({ ...g, dates: g.dates.sort() }));
    return {
      upcoming: all.filter((g) => g.dates[g.dates.length - 1] >= today).sort((a, b) => a.dates[0].localeCompare(b.dates[0])),
      past: all.filter((g) => g.dates[g.dates.length - 1] < today).sort((a, b) => b.dates[0].localeCompare(a.dates[0])),
    };
  }, [blocks, today]);

  const release = async (g: Group) => {
    const target = g.blocks.filter((b) => b.date >= today);
    await confirmDialog({
      title: '利用停止を解除しますか？',
      message: `${g.roomIds.map(roomLabel).join('、')}\n${periodText(g.dates.filter((d) => d >= today))}（${timeText(g, settings)}）\n利用停止でキャンセルした予約は戻りません。`,
      confirmLabel: '解除する',
      busyLabel: '解除しています…',
      onConfirm: async () => {
        const r = await request(() => deleteBlocks(target.map((b) => b.id)));
        if (r.ok) toast.success('利用停止を解除しました');
        else toast.error('解除できませんでした', r.error);
      },
    });
  };

  const list = tab === 'upcoming' ? groups.upcoming : groups.past;

  return (
    <div className="page">
      <AdminHeader title="利用停止設定" />
      <div className="blocks-layout">
        <form className="card" onSubmit={(ev) => void submit(ev)} noValidate aria-label="利用停止の設定" aria-busy={!!busy}>
          <div className="card-header bordered">
            <h2 className="card-title">
              <Lock size={17} aria-hidden="true" /> 利用停止を設定
            </h2>
          </div>
          <div className="card-body form-stack">
            {errors.form && <div className="alert alert-danger">{errors.form}</div>}
            <div className="field">
              <span className="field-label">
                対象の会議室<span className="req" aria-hidden="true">*</span>
              </span>
              <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <select
                  className="select"
                  value={siteId}
                  onChange={(ev) => {
                    setSiteId(ev.target.value);
                    setRoomIds([]);
                  }}
                  aria-label="拠点"
                >
                  {sites.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-ghost btn-sm nowrap" onClick={() => setRoomIds(allSelected ? [] : siteRooms.map((r) => r.id))}>
                  {allSelected ? '選択を解除' : 'すべて選択'}
                </button>
              </div>
              <div className="room-pick" role="group" aria-label="会議室">
                {siteRooms.map((r) => (
                  <label key={r.id} className={`room-pick-item ${roomIds.includes(r.id) ? 'on' : ''}`}>
                    <input type="checkbox" checked={roomIds.includes(r.id)} onChange={() => toggleRoom(r.id)} />
                    <span>
                      {r.name}
                      <small>{r.floor}階</small>
                    </span>
                  </label>
                ))}
              </div>
              <FieldError message={errors.rooms} />
            </div>

            <div className="field">
              <span className="field-label">
                期間<span className="req" aria-hidden="true">*</span>
              </span>
              <div className="row" style={{ gap: 6 }}>
                <DatePicker value={from} min={today} onChange={(d) => {
                    setFrom(d);
                    if (d > to) setTo(d);
                  }} ariaLabel="開始日" size="sm" />
                <span>〜</span>
                <DatePicker value={to} min={from} max={addDays(from, MAX_DAYS - 1)} onChange={setTo} ariaLabel="終了日" size="sm" />
              </div>
              <label className="check" style={{ marginTop: 8, fontSize: 13.5 }}>
                <input type="checkbox" checked={skipOff} onChange={(ev) => setSkipOff(ev.target.checked)} />
                土日・祝日を除く
              </label>
              <FieldError message={errors.dates} />
            </div>

            <div className="field">
              <span className="field-label">時間帯</span>
              <div className="row" style={{ gap: 12 }}>
                <label className="switch">
                  <input type="checkbox" checked={allDay} onChange={(ev) => setAllDay(ev.target.checked)} />
                  <span className="switch-track" />
                  <span className="text-sm">終日</span>
                </label>
                {!allDay && (
                  <div className="time-range">
                    <TimeSelect value={start} onChange={setStart} max={settings.closeTime - settings.slotMinutes} ariaLabel="開始時刻" size="sm" />
                    <span>〜</span>
                    <TimeSelect value={end} onChange={setEnd} min={start + settings.slotMinutes} ariaLabel="終了時刻" size="sm" />
                  </div>
                )}
              </div>
              <FieldError message={errors.time} />
            </div>

            <Field label="理由" required error={errors.reason} htmlFor="blk-reason" help="予約画面とタイムラインに表示">
              <input id="blk-reason" className="input" value={reason} maxLength={40} onChange={(ev) => setReason(ev.target.value)} placeholder="例: 定期メンテナンス" />
              <div className="row-wrap" style={{ gap: 6, marginTop: 8 }}>
                {REASONS.map((r) => (
                  <button key={r} type="button" className="chip" aria-pressed={reason === r} onClick={() => setReason(r)}>
                    {r}
                  </button>
                ))}
              </div>
            </Field>

            <div className={`block-preview ${conflicts.length ? 'warn' : ''}`} aria-live="polite">
              <div className="block-preview-sum">
                <CalendarOff aria-hidden="true" />
                <span>
                  {roomIds.length && dates.length ? (
                    <>
                      <strong>{roomIds.length}室</strong> × <strong>{dates.length}日</strong>（{periodText(dates)}・{allDay ? '終日' : formatRange(s, e)}）
                    </>
                  ) : (
                    '会議室と期間を選ぶと、重なる予約を確認できます'
                  )}
                </span>
              </div>
              {conflicts.length > 0 && (
                <>
                  <p className="block-preview-warn">
                    <CircleAlert aria-hidden="true" /> 重複する予約が <strong>{conflicts.length}件</strong> あります
                  </p>
                  <ul className="block-conflicts">
                    {conflicts.slice(0, 5).map((r) => (
                      <li key={r.id}>
                        <span className="num">
                          {formatDate(r.date)} {formatRange(r.start, r.end)}
                        </span>
                        <span>{roomLabel(r.roomId)}</span>
                        <span className="muted">
                          {r.title}（{users.get(r.organizerId)?.name}）
                        </span>
                      </li>
                    ))}
                    {conflicts.length > 5 && <li className="muted">ほか {conflicts.length - 5}件</li>}
                  </ul>
                  <label className="check" style={{ fontSize: 13.5 }}>
                    <input type="checkbox" checked={cancelConflicts} onChange={(ev) => setCancelConflicts(ev.target.checked)} data-testid="cancel-conflicts" />
                    これらの予約をキャンセルし、予約者に通知する
                  </label>
                  <FieldError message={errors.conflicts} />
                </>
              )}
            </div>
          </div>
          <div className="card-footer" style={{ justifyContent: 'flex-end' }}>
            <Button type="submit" className="btn btn-primary" busy={!!busy} busyLabel="設定しています…" data-testid="submit-block">
              <Lock /> 利用停止を設定
            </Button>
          </div>
        </form>

        <section className="card" aria-label="設定済みの利用停止">
          <div className="tabs" role="tablist" style={{ padding: '0 12px' }}>
            <button type="button" role="tab" className="tab" aria-selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
              予定・実施中<span className="count">{groups.upcoming.length}</span>
            </button>
            <button type="button" role="tab" className="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')}>
              終了<span className="count">{groups.past.length}</span>
            </button>
          </div>
          {list.length === 0 ? (
            <Empty icon={<CalendarOff />} title={tab === 'upcoming' ? '予定されている利用停止はありません' : '終了した利用停止はありません'} />
          ) : (
            <ul className="block-groups">
              {list.map((g) => {
                const ongoing = g.dates[0] <= today && g.dates[g.dates.length - 1] >= today;
                return (
                  <li key={g.key} data-testid={`block-group-${g.key}`}>
                    <div className="block-group-main">
                      <div className="row" style={{ gap: 8 }}>
                        <strong>{g.reason}</strong>
                        {ongoing && <span className="badge badge-warning">実施中</span>}
                      </div>
                      <div className="block-group-meta">
                        <span className="num">
                          {periodText(g.dates)}
                          {g.dates.length > 1 && `（${g.dates.length}日）`}
                        </span>
                        <span className="num">{timeText(g, settings)}</span>
                      </div>
                      <div className="text-sm">{g.roomIds.map(roomLabel).join('、')}</div>
                      <div className="muted text-xs">
                        設定: {users.get(g.createdBy)?.name ?? '—'}・{formatDateTime(g.createdAt)}
                      </div>
                    </div>
                    {tab === 'upcoming' && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void release(g)}>
                        <Unlock /> 解除
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function periodText(dates: string[]): string {
  if (!dates.length) return '';
  const first = dates[0];
  const last = dates[dates.length - 1];
  return first === last ? formatDate(first) : `${formatDate(first)}〜${formatDate(last)}`;
}

function timeText(g: Pick<Group, 'start' | 'end'>, settings: { openTime: number; closeTime: number }): string {
  return g.start <= settings.openTime && g.end >= settings.closeTime ? '終日' : formatRange(g.start, g.end);
}
