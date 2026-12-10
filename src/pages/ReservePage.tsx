import {
  Building,
  CalendarArrowDown,
  CalendarCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Info,
  ListChecks,
  Maximize,
  ShieldCheck,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { downloadIcs } from '../components/reservation/actions';
import { canManage, canSeeDetails } from '../components/reservation/display';
import { ParticipantsInput } from '../components/reservation/ParticipantsInput';
import { DayBar } from '../components/room/DayBar';
import { RoomImage } from '../components/room/RoomImage';
import { Button } from '../components/ui/Button';
import { DatePicker } from '../components/ui/DatePicker';
import { EquipmentIcon } from '../components/ui/EquipmentIcon';
import { FieldError } from '../components/ui/Field';
import { TimeSelect } from '../components/ui/TimeSelect';
import { toast } from '../components/ui/toast';
import { DayIndex, suggestRooms, suggestTimes } from '../domain/availability';
import { getHolidayName } from '../domain/holidays';
import { defaultUntil, expandRecurrence, MAX_OCCURRENCES } from '../domain/recurrence';
import { addDays, floorTo, formatDate, formatDateLong, formatDuration, formatRange, isDateStr, nowMinutes, timeToMinutes, toDateStr } from '../domain/time';
import { PURPOSES, RECURRENCE_LABEL, ROOM_TYPE_LABEL, type Purpose, type RecurrenceFreq, type Reservation } from '../domain/types';
import { isEditable, TITLE_MAX, validateReservation, type ReservationField } from '../domain/validation';
import { useCurrentUser, useDepartmentMap, useDocumentTitle, useEquipmentMap, useRoomLabel, useSiteMap, useSortedSites, useUserMap } from '../store/hooks';
import { useBusy } from '../store/network';
import { createReservations, updateReservation, useAppStore, type ReservationPayload } from '../store/store';
import { nextSlot } from './searchParams';

const TITLE_SUGGESTIONS = ['定例会議', '打合せ', '来客対応', '面接', '1on1', '勉強会'];

interface FormState {
  roomId: string;
  date: string;
  start: number;
  end: number;
  title: string;
  attendees: number;
  organizerId: string;
  participantIds: string[];
  purpose: Purpose;
  external: boolean;
  online: boolean;
  isPrivate: boolean;
  note: string;
  freq: RecurrenceFreq;
  until: string;
  skipConflicts: boolean;
}

export function ReservePage() {
  const { id: editId } = useParams();
  const [params] = useSearchParams();
  const editing = useAppStore((s) => (editId ? s.reservations.find((r) => r.id === editId) : undefined));
  const copyFrom = useAppStore((s) => {
    const cid = params.get('copy');
    return cid ? s.reservations.find((r) => r.id === cid) : undefined;
  });
  const user = useCurrentUser();

  if (editId) {
    if (!editing) return <Missing />;
    if (!canManage(editing, user) || !isEditable(editing, new Date())) {
      return (
        <div className="page">
          <div className="card">
            <div className="empty">
              <CircleAlert aria-hidden="true" />
              <div className="empty-title">この予約は変更できません</div>
              <div className="text-sm">終了・キャンセル済みの予約と、他の人の予約は変更できません。</div>
              <Link to={`/reservations/${editing.id}`} className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}>
                予約の詳細に戻る
              </Link>
            </div>
          </div>
        </div>
      );
    }
  }
  // key で編集対象・複製元が変わったらフォームを初期化
  return <ReserveForm key={editId ?? params.toString()} editing={editing} copyFrom={copyFrom} />;
}

function Missing() {
  return (
    <div className="page">
      <div className="card">
        <div className="empty">
          <CircleAlert aria-hidden="true" />
          <div className="empty-title">予約が見つかりません</div>
          <Link to="/reservations" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}>
            予約一覧へ
          </Link>
        </div>
      </div>
    </div>
  );
}

function ReserveForm({ editing, copyFrom }: { editing?: Reservation; copyFrom?: Reservation }) {
  useDocumentTitle(editing ? '予約の変更' : '予約登録');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const settings = useAppStore((s) => s.settings);
  const rooms = useAppStore((s) => s.rooms);
  const index = useAppStore((s) => s.index);
  const reservations = useAppStore((s) => s.reservations);
  const users = useAppStore((s) => s.users);
  const user = useCurrentUser();
  const userMap = useUserMap();
  const deps = useDepartmentMap();
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const eqMap = useEquipmentMap();
  const isAdmin = user.role === 'admin';

  const [form, setForm] = useState<FormState>(() => {
    const now = new Date();
    const slot = nextSlot(now, settings);
    const source = editing ?? copyFrom;
    const qsStart = timeToMinutes(params.get('start') ?? '');
    const qsEnd = timeToMinutes(params.get('end') ?? '');
    const qsDate = params.get('date');
    const roomId = params.get('room') ?? source?.roomId ?? rooms.find((r) => r.status === 'active')?.id ?? '';
    const room = rooms.find((r) => r.id === roomId);
    let date = qsDate && isDateStr(qsDate) ? qsDate : (editing?.date ?? slot.date);
    let start = Number.isFinite(qsStart) ? qsStart : (source?.start ?? slot.start);
    let end = Number.isFinite(qsEnd) && qsEnd > start ? qsEnd : (source?.end ?? start + settings.defaultDuration);
    if (copyFrom && !qsDate) {
      date = copyFrom.date >= toDateStr(now) ? copyFrom.date : slot.date;
      if (date === toDateStr(now) && start < nowMinutes(now)) {
        const dur = end - start;
        start = slot.start;
        end = start + dur;
      }
    }
    const people = Number(params.get('people'));
    return {
      roomId,
      date,
      start,
      end,
      title: source?.title ?? '',
      attendees: source?.attendees ?? (people > 0 ? Math.min(people, room?.capacity ?? people) : Math.min(room?.capacity ?? 4, 4)),
      organizerId: editing?.organizerId ?? user.id,
      participantIds: source?.participantIds ?? [],
      purpose: source?.purpose ?? '社内会議',
      external: source?.external ?? false,
      online: source?.online ?? false,
      isPrivate: source?.isPrivate ?? false,
      note: source?.note ?? '',
      freq: 'none',
      until: defaultUntil(date, 'weekly'),
      skipConflicts: false,
    };
  });
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<ReservationField, boolean>>>({});
  const [done, setDone] = useState<{ created: Reservation[]; skipped: string[]; pending: boolean } | null>(null);
  const [busy, run] = useBusy();
  // 検索結果やタイムラインから来た場合（会議室・時間が決まっている）は会議名から入力できるようにする
  const focusTitle = !editing && params.has('room');

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const room = rooms.find((r) => r.id === form.roomId);
  const now = new Date();
  const today = toDateStr(now);

  const validation = useMemo(
    () =>
      validateReservation(
        { roomId: form.roomId, date: form.date, start: form.start, end: form.end, title: form.title, attendees: form.attendees, organizerId: form.organizerId },
        {
          room,
          settings,
          index,
          now: new Date(),
          isAdmin,
          editing,
          organizerReservations: reservations.filter((r) => r.organizerId === form.organizerId && r.date === form.date),
        },
      ),
    [form, room, settings, index, isAdmin, editing, reservations],
  );

  // 繰り返し予約の展開と各日の空き確認
  const occurrences = useMemo(() => {
    if (editing || form.freq === 'none' || !room) return [];
    return expandRecurrence(form.date, form.freq, form.until).map((date) => ({
      date,
      conflict: !index.isFree({ roomId: room.id, date, start: form.start, end: form.end }),
      holiday: getHolidayName(date),
    }));
  }, [editing, form.freq, form.date, form.until, form.start, form.end, room, index]);
  const conflictCount = occurrences.filter((o) => o.conflict).length;
  const recurring = occurrences.length > 1;

  // 重複時の代替案
  const duration = form.end - form.start;
  const suggestions = useMemo(() => {
    if (!room || !validation.conflicts.length || recurring) return { times: [], rooms: [] };
    const earliest = form.date === today ? floorTo(nowMinutes(new Date()), settings.slotMinutes) : undefined;
    return {
      times: suggestTimes({ busy: index.busyRanges(room.id, form.date, editing?.id), desiredStart: form.start, duration, settings, earliest, limit: 4 }),
      rooms: suggestRooms({ index: editing ? new DayIndex(reservations.filter((r) => r.id !== editing.id), useAppStore.getState().blocks) : index, rooms, baseRoom: room, date: form.date, start: form.start, end: form.end, attendees: form.attendees, limit: 3 }),
    };
  }, [room, validation.conflicts.length, recurring, form.date, form.start, form.attendees, form.end, today, settings, index, editing, duration, reservations, rooms]);

  const showError = (field: ReservationField) => (submitted || touched[field] || field === 'time' || field === 'date' || field === 'room' ? validation.errors[field] : undefined);
  // 繰り返しで重複を除外する場合は、初回日の重複エラーを無視する
  const timeErrorIsConflictOnly = validation.conflicts.length > 0 && recurring && form.skipConflicts;
  const blockingErrors = Object.entries(validation.errors).filter(([k]) => !(k === 'time' && timeErrorIsConflictOnly));
  const canSubmit = blockingErrors.length === 0 && (!recurring || conflictCount === 0 || (form.skipConflicts && conflictCount < occurrences.length));

  const roomsBySite = useMemo(
    () => sites.map((s) => ({ site: s, rooms: rooms.filter((r) => r.siteId === s.id).sort((a, b) => a.order - b.order) })),
    [sites, rooms],
  );

  const sameDay = room ? index.roomReservations(room.id, form.date).filter((r) => (r.status === 'confirmed' || r.status === 'pending') && r.id !== editing?.id) : [];
  const blocksToday = room ? index.roomBlocks(room.id, form.date) : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (!canSubmit) {
      toast.error('入力内容を確認してください', blockingErrors.map(([, v]) => v).join('\n'));
      return;
    }
    const payload: ReservationPayload = {
      roomId: form.roomId,
      date: form.date,
      start: form.start,
      end: form.end,
      title: form.title,
      attendees: form.attendees,
      organizerId: form.organizerId,
      participantIds: form.participantIds,
      purpose: form.purpose,
      external: form.external,
      online: form.online,
      isPrivate: form.isPrivate,
      note: form.note,
    };
    if (editing) {
      const result = await run('submit', () => updateReservation(editing.id, payload));
      if (!result) return;
      if (!result.ok) {
        toast.error('予約を変更できませんでした', result.error);
        return;
      }
      toast.success(result.value.pending ? '変更を申請しました' : '予約を変更しました', result.value.pending ? '管理者の承認後に確定します' : `${formatDate(form.date)} ${formatRange(form.start, form.end)}`);
      navigate(`/reservations/${editing.id}`);
      return;
    }
    const dates = recurring ? occurrences.map((o) => o.date) : [form.date];
    const result = await run('submit', () => createReservations(payload, dates, form.skipConflicts));
    if (!result) return;
    if (!result.ok) {
      toast.error('予約できませんでした', result.error);
      return;
    }
    setDone(result.value);
    window.scrollTo({ top: 0 });
  };

  if (done) return <Completed done={done} />;

  const organizer = userMap.get(form.organizerId);

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="パンくずリスト" style={{ marginBottom: 10 }}>
        <Link to="/">ホーム</Link>
        <ChevronRight aria-hidden="true" />
        {editing ? (
          <>
            <Link to="/reservations">予約の確認・変更</Link>
            <ChevronRight aria-hidden="true" />
            <span>予約の変更</span>
          </>
        ) : (
          <>
            <Link to="/search">会議室検索</Link>
            <ChevronRight aria-hidden="true" />
            <span>予約登録</span>
          </>
        )}
      </nav>
      <div className="page-header">
        <div>
          <h1 className="page-title">{editing ? '予約の変更' : copyFrom ? '予約登録（複製）' : '予約登録'}</h1>
        </div>
      </div>

      <form className="reserve-layout" onSubmit={(e) => void submit(e)} noValidate aria-busy={!!busy}>
        <aside className="card reserve-room">
          {room ? (
            <>
              <RoomImage room={room} className="reserve-room-img" sizes="340px" eager />
              <div className="card-body">
                <h2 className="reserve-room-name">
                  {siteMap.get(room.siteId)?.name} {room.name}
                </h2>
                <div className="muted text-sm">{ROOM_TYPE_LABEL[room.type]}</div>
                <div className="result-specs" style={{ marginTop: 10 }}>
                  <span>
                    <Users aria-hidden="true" /> {room.capacity}名
                  </span>
                  <span>
                    <Building aria-hidden="true" /> {room.floor}階
                  </span>
                  <span>
                    <Maximize aria-hidden="true" /> {room.area}㎡
                  </span>
                </div>
                <div className="tag-list" style={{ marginTop: 10 }}>
                  {room.equipmentIds.map((id) => {
                    const eq = eqMap.get(id);
                    return eq ? (
                      <span className="tag" key={id}>
                        <EquipmentIcon icon={eq.icon} size={12} />
                        {eq.name}
                      </span>
                    ) : null;
                  })}
                </div>
                {room.requiresApproval && (
                  <div className="alert alert-info" style={{ marginTop: 12 }}>
                    <ShieldCheck />
                    <div className="text-sm">
                      <strong>承認制の会議室です。</strong>
                      {isAdmin ? '管理者の予約はそのまま確定します。' : '管理者の承認後に予約が確定します。'}
                    </div>
                  </div>
                )}
                <div className="panel-section-title" style={{ marginTop: 16 }}>
                  {formatDate(form.date)} の予約状況
                </div>
                <DayBar roomId={room.id} date={form.date} window={{ start: form.start, end: form.end }} conflict={validation.conflicts.length > 0} />
                <ul className="day-list">
                  {/* 利用停止と予約を時刻順に並べる */}
                  {[...blocksToday.map((b) => ({ kind: 'block' as const, start: b.start, item: b })), ...sameDay.map((r) => ({ kind: 'reservation' as const, start: r.start, item: r }))]
                    .sort((a, b) => a.start - b.start)
                    .map((x) =>
                      x.kind === 'block' ? (
                        <li key={x.item.id} className="day-list-item block">
                          <span className="num">{formatRange(x.item.start, x.item.end)}</span>
                          <span className="truncate">{x.item.reason}</span>
                        </li>
                      ) : (
                        <li key={x.item.id} className={`day-list-item ${x.item.status === 'pending' ? 'pending' : ''}`}>
                          <span className="num">{formatRange(x.item.start, x.item.end)}</span>
                          <span className="truncate">{canSeeDetails(x.item, user) ? x.item.title : '予約済み'}</span>
                          {x.item.status === 'pending' && <span className="badge badge-warning">承認待ち</span>}
                        </li>
                      ),
                    )}
                  {sameDay.length === 0 && blocksToday.length === 0 && <li className="muted text-sm">予約なし</li>}
                </ul>
              </div>
            </>
          ) : (
            <div className="card-body muted">会議室を選んでください</div>
          )}
        </aside>

        <section className="card reserve-form" aria-label="予約情報">
          <div className="card-header bordered">
            <h2 className="card-title" style={{ fontSize: 16 }}>
              予約内容
            </h2>
            <span className="spacer" />
            <span className="text-xs muted">
              <span className="req">*</span> 必須
            </span>
          </div>
          <div className="card-body">
            <div className="form-grid">
              <label className="field-label" htmlFor="f-title">
                会議名<span className="req">*</span>
              </label>
              <div className="field">
                <input
                  id="f-title"
                  className="input"
                  value={form.title}
                  maxLength={TITLE_MAX + 10}
                  onChange={(e) => set('title', e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, title: true }))}
                  placeholder="例: 無線LAN更改 打合せ"
                  aria-invalid={!!showError('title')}
                  autoComplete="off"
                  autoFocus={focusTitle}
                />
                <div className="row-wrap" style={{ gap: 6 }}>
                  {!form.title &&
                    TITLE_SUGGESTIONS.map((t) => (
                      <button type="button" key={t} className="chip" style={{ height: 26, fontSize: 12 }} onClick={() => set('title', t)}>
                        {t}
                      </button>
                    ))}
                  <span className="spacer" />
                  <span className={`text-xs ${form.title.length > TITLE_MAX ? '' : 'muted'}`} style={form.title.length > TITLE_MAX ? { color: 'var(--c-danger-600)' } : undefined}>
                    {form.title.length}/{TITLE_MAX}
                  </span>
                </div>
                <FieldError message={showError('title')} />
              </div>

              <label className="field-label" htmlFor="f-room">
                会議室<span className="req">*</span>
              </label>
              <div className="field">
                <select id="f-room" className="select" value={form.roomId} onChange={(e) => set('roomId', e.target.value)} aria-invalid={!!showError('room')}>
                  {roomsBySite.map(({ site, rooms: list }) => (
                    <optgroup key={site.id} label={site.name}>
                      {list.map((r) => (
                        <option key={r.id} value={r.id} disabled={r.status !== 'active'}>
                          {r.name}（{r.capacity}名・{r.floor}階）{r.status !== 'active' ? ' 利用停止中' : ''}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <FieldError message={showError('room')} />
              </div>

              <span className="field-label">
                利用日時<span className="req">*</span>
              </span>
              <div className="field">
                <div className="row-wrap" style={{ gap: 8 }}>
                  <DatePicker
                    value={form.date}
                    onChange={(d) => setForm((f) => ({ ...f, date: d, until: f.freq === 'none' ? f.until : defaultUntil(d, f.freq) }))}
                    min={editing && editing.date < today ? editing.date : today}
                    max={isAdmin ? addDays(today, 730) : addDays(today, settings.maxAdvanceDays)}
                    ariaLabel="利用日"
                    invalid={!!showError('date')}
                  />
                  <div className="time-range">
                    <TimeSelect
                      value={form.start}
                      onChange={(start) => setForm((f) => ({ ...f, start, end: Math.min(settings.closeTime, start + Math.max(settings.slotMinutes, f.end - f.start)) }))}
                      max={settings.closeTime - settings.slotMinutes}
                      ariaLabel="開始時刻"
                      invalid={!!showError('time')}
                    />
                    <span>〜</span>
                    <TimeSelect value={form.end} onChange={(end) => set('end', end)} min={form.start + settings.slotMinutes} ariaLabel="終了時刻" invalid={!!showError('time')} />
                  </div>
                  <span className="badge badge-neutral">
                    <Clock /> {duration > 0 ? formatDuration(duration) : '—'}
                  </span>
                </div>
                <FieldError message={showError('date')} />
                {!(timeErrorIsConflictOnly && validation.errors.time) && <FieldError message={showError('time')} />}
                {validation.conflicts.length > 0 && !recurring && (
                  <div className="suggest-box" data-testid="conflict-box">
                    <div className="suggest-title">
                      <TriangleAlert aria-hidden="true" /> この時間は予約が入っています
                    </div>
                    <ul className="text-sm" style={{ marginBottom: 8 }}>
                      {validation.conflicts.map((cf) =>
                        cf.kind === 'reservation' ? (
                          <li key={cf.reservation.id}>
                            {formatRange(cf.reservation.start, cf.reservation.end)}「{canSeeDetails(cf.reservation, user) ? cf.reservation.title : '予約済み'}」
                            {cf.reservation.status === 'pending' && '（承認待ち）'}
                          </li>
                        ) : (
                          <li key={cf.block.id}>
                            {formatRange(cf.block.start, cf.block.end)} 利用停止（{cf.block.reason}）
                          </li>
                        ),
                      )}
                    </ul>
                    {suggestions.times.length > 0 && (
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <span className="text-sm" style={{ fontWeight: 600 }}>
                          空いている時間
                        </span>
                        {suggestions.times.map((t) => (
                          <button type="button" key={t.start} className="chip" onClick={() => setForm((f) => ({ ...f, start: t.start, end: t.end }))} data-testid="suggest-time">
                            {formatRange(t.start, t.end)}
                          </button>
                        ))}
                      </div>
                    )}
                    {suggestions.rooms.length > 0 && (
                      <div className="row-wrap" style={{ gap: 6, marginTop: 8 }}>
                        <span className="text-sm" style={{ fontWeight: 600 }}>
                          同じ時間に空いている会議室
                        </span>
                        {suggestions.rooms.map((r) => (
                          <button type="button" key={r.id} className="chip" onClick={() => set('roomId', r.id)} data-testid="suggest-room">
                            {r.name}（{r.capacity}名）
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <label className="field-label" htmlFor="f-attendees">
                利用人数<span className="req">*</span>
              </label>
              <div className="field">
                <div className="row" style={{ gap: 8 }}>
                  <select
                    id="f-attendees"
                    className="select"
                    style={{ width: 110 }}
                    value={form.attendees}
                    onChange={(e) => set('attendees', Number(e.target.value))}
                    aria-invalid={!!showError('attendees')}
                  >
                    {Array.from({ length: Math.max(room?.capacity ?? 1, form.attendees, 1) }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <span>名</span>
                  {room && <span className="muted text-sm">（定員 {room.capacity}名）</span>}
                </div>
                <FieldError message={showError('attendees')} />
              </div>

              {!editing && (
                <>
                  <span className="field-label">繰り返し</span>
                  <div className="field">
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <select
                        className="select"
                        style={{ width: 190 }}
                        value={form.freq}
                        onChange={(e) => {
                          const freq = e.target.value as RecurrenceFreq;
                          setForm((f) => ({ ...f, freq, until: defaultUntil(f.date, freq) }));
                        }}
                        aria-label="繰り返し"
                      >
                        {(Object.keys(RECURRENCE_LABEL) as RecurrenceFreq[]).map((k) => (
                          <option key={k} value={k}>
                            {RECURRENCE_LABEL[k]}
                          </option>
                        ))}
                      </select>
                      {form.freq !== 'none' && (
                        <>
                          <span className="text-sm muted">終了日</span>
                          <DatePicker value={form.until} onChange={(d) => set('until', d)} min={addDays(form.date, 1)} max={addDays(form.date, 365)} ariaLabel="繰り返しの終了日" />
                        </>
                      )}
                    </div>
                    {recurring && (
                      <div className="occurrences">
                        <div className="row" style={{ marginBottom: 6 }}>
                          <ListChecks aria-hidden="true" style={{ width: 16, height: 16, color: 'var(--c-brand-600)' }} />
                          <strong className="text-sm">
                            全{occurrences.length}回{occurrences.length >= MAX_OCCURRENCES ? `（上限${MAX_OCCURRENCES}回）` : ''}
                          </strong>
                          {conflictCount > 0 ? (
                            <span className="badge badge-danger">{conflictCount}回が重複</span>
                          ) : (
                            <span className="badge badge-success">すべて予約可能</span>
                          )}
                        </div>
                        <div className="occ-list">
                          {occurrences.map((o) => (
                            <span key={o.date} className={`occ ${o.conflict ? 'conflict' : ''}`} title={o.conflict ? '既に予約が入っています' : o.holiday}>
                              {o.conflict ? <CircleAlert /> : <CircleCheck />}
                              {formatDate(o.date)}
                            </span>
                          ))}
                        </div>
                        {conflictCount > 0 && (
                          <label className="check" style={{ marginTop: 8 }}>
                            <input type="checkbox" checked={form.skipConflicts} onChange={(e) => set('skipConflicts', e.target.checked)} />
                            重複する{conflictCount}回を除いて予約する
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="form-divider">任意項目</div>

              <span className="field-label">予約者</span>
              <div className="field">
                {isAdmin ? (
                  <select className="select" value={form.organizerId} onChange={(e) => set('organizerId', e.target.value)} aria-label="予約者">
                    {users
                      .filter((u) => u.active || u.id === form.organizerId)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}（{deps.get(u.departmentId)?.name}）{u.id === user.id ? ' ※自分' : ''}
                        </option>
                      ))}
                  </select>
                ) : (
                  <div style={{ paddingTop: 8 }}>
                    <div style={{ fontWeight: 600 }}>{organizer?.name}</div>
                    <div className="muted text-sm">{deps.get(organizer?.departmentId ?? '')?.name}</div>
                  </div>
                )}
                {isAdmin && form.organizerId !== user.id && <div className="field-help">代理予約になります（予約者に通知）</div>}
              </div>

              <label className="field-label" htmlFor="f-participants">
                参加者
              </label>
              <div className="field">
                <ParticipantsInput id="f-participants" value={form.participantIds} onChange={(ids) => set('participantIds', ids)} exclude={[form.organizerId]} />
              </div>

              <label className="field-label" htmlFor="f-purpose">
                利用目的
              </label>
              <div className="field">
                <select id="f-purpose" className="select" style={{ maxWidth: 260 }} value={form.purpose} onChange={(e) => set('purpose', e.target.value as Purpose)}>
                  {PURPOSES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <span className="field-label">社外参加者</span>
              <div className="field">
                <div className="row" style={{ gap: 24, paddingTop: 8 }} role="radiogroup" aria-label="社外参加者">
                  <label className="radio">
                    <input type="radio" name="external" checked={form.external} onChange={() => set('external', true)} /> あり
                  </label>
                  <label className="radio">
                    <input type="radio" name="external" checked={!form.external} onChange={() => set('external', false)} /> なし
                  </label>
                </div>
              </div>

              <span className="field-label">Teams会議</span>
              <div className="field" style={{ paddingTop: 8 }}>
                <label className="check">
                  <input type="checkbox" checked={form.online} onChange={(e) => set('online', e.target.checked)} />
                  Teams会議を利用する
                </label>
                {form.online && room && !room.equipmentIds.includes('teams') && (
                  <div className="field-help" style={{ color: 'var(--c-warning-700)' }}>
                    この会議室には Teams 用の設備がありません
                  </div>
                )}
              </div>

              <span className="field-label">公開設定</span>
              <div className="field" style={{ paddingTop: 8 }}>
                <label className="check">
                  <input type="checkbox" checked={form.isPrivate} onChange={(e) => set('isPrivate', e.target.checked)} />
                  会議名をほかの人に表示しない
                </label>
              </div>

              <label className="field-label" htmlFor="f-note">
                備考
              </label>
              <div className="field">
                <textarea id="f-note" className="textarea" rows={3} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="例: 資料は事前に共有します。" maxLength={500} />
              </div>
            </div>

            {validation.warnings.length > 0 && (
              <div className="alert alert-warning" style={{ marginTop: 18 }}>
                <Info />
                <div className="text-sm">
                  {validation.warnings.map((w) => (
                    <div key={w}>{w}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="card-footer reserve-footer">
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate(-1)} disabled={!!busy}>
              戻る
            </button>
            <Button
              type="submit"
              className="btn btn-primary btn-lg"
              data-testid="submit-reservation"
              aria-disabled={!canSubmit}
              busy={busy === 'submit'}
              busyLabel={editing ? '保存しています…' : room?.requiresApproval && !isAdmin ? '申請しています…' : '予約しています…'}
            >
              {editing ? '変更を保存' : room?.requiresApproval && !isAdmin ? '承認を申請する' : recurring ? `${occurrences.length - (form.skipConflicts ? conflictCount : 0)}件を予約する` : '予約する'}
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}

function Completed({ done }: { done: { created: Reservation[]; skipped: string[]; pending: boolean } }) {
  useDocumentTitle(done.pending ? '承認申請の受付' : '予約完了');
  const roomLabel = useRoomLabel();
  const userMap = useUserMap();
  const first = done.created[0];
  const navigate = useNavigate();
  return (
    <div className="page">
      <div className="card done-card" data-testid="reservation-done">
        <div className={`done-icon ${done.pending ? 'pending' : ''}`}>{done.pending ? <ShieldCheck /> : <CalendarCheck />}</div>
        <h1 className="page-title" style={{ textAlign: 'center' }}>
          {done.pending ? '承認申請を受け付けました' : '予約が完了しました'}
        </h1>
        {done.pending && (
          <p className="page-desc" style={{ textAlign: 'center' }}>
            管理者の承認後に確定します。結果は通知でお知らせします。
          </p>
        )}
        <dl className="dl done-dl">
          <dt>会議名</dt>
          <dd style={{ fontWeight: 700 }}>{first.title}</dd>
          <dt>会議室</dt>
          <dd>{roomLabel(first.roomId)}</dd>
          <dt>利用日時</dt>
          <dd>
            {done.created.length > 1 ? (
              <>
                {formatRange(first.start, first.end)}・全{done.created.length}回
                <div className="occ-list" style={{ marginTop: 6 }}>
                  {done.created.map((r) => (
                    <span key={r.id} className="occ">
                      <CircleCheck />
                      {formatDate(r.date)}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              `${formatDateLong(first.date)} ${formatRange(first.start, first.end)}`
            )}
          </dd>
          {done.skipped.length > 0 && (
            <>
              <dt>除外した日</dt>
              <dd className="muted">{done.skipped.map((d) => formatDate(d)).join('、')}</dd>
            </>
          )}
          <dt>状態</dt>
          <dd>{done.pending ? <span className="badge badge-warning">承認待ち</span> : <span className="badge badge-success">予約確定</span>}</dd>
        </dl>
        <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 20 }}>
          <Link to={`/reservations/${first.id}`} className="btn btn-primary">
            予約の詳細を見る
          </Link>
          <Link to="/reservations" className="btn btn-secondary">
            予約一覧へ
          </Link>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/search')}>
            続けて予約
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => downloadIcs(first, roomLabel(first.roomId), userMap.get(first.organizerId)?.name ?? '')}>
            <CalendarArrowDown /> カレンダーに追加
          </button>
        </div>
      </div>
    </div>
  );
}
