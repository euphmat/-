import { CircleAlert, Download, ImagePlus, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { RoomImage } from '../../components/room/RoomImage';
import { Button } from '../../components/ui/Button';
import { confirmDialog } from '../../components/ui/confirm';
import { Empty } from '../../components/ui/Empty';
import { EquipmentIcon } from '../../components/ui/EquipmentIcon';
import { Field } from '../../components/ui/Field';
import { resizeImage } from '../../components/ui/imageResize';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../components/ui/toast';
import { downloadCsv, toCsv } from '../../domain/csv';
import { newId } from '../../domain/id';
import { toDateStr } from '../../domain/time';
import { ROOM_TYPE_LABEL, ROOM_TYPES, type Equipment, type Room, type RoomType } from '../../domain/types';
import { useEquipmentMap, useNow, useSiteMap, useSortedSites } from '../../store/hooks';
import { request, useBusy } from '../../store/network';
import { deleteRoom, saveRoom, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

export default function AdminRooms() {
  const rooms = useAppStore((s) => s.rooms);
  const reservations = useAppStore((s) => s.reservations);
  const equipment = useAppStore((s) => s.equipment);
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const eqMap = useEquipmentMap();
  const today = toDateStr(useNow());
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [site, setSite] = useState('all');
  const [type, setType] = useState<'all' | RoomType>('all');
  const [status, setStatus] = useState<'all' | Room['status']>('all');

  const editId = params.get('edit');
  const creating = params.get('new') === '1';
  const editing = editId ? rooms.find((r) => r.id === editId) : undefined;
  const closeForm = () => setParams({}, { replace: true });

  const upcoming = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of reservations) {
      if (r.date >= today && (r.status === 'confirmed' || r.status === 'pending')) m.set(r.roomId, (m.get(r.roomId) ?? 0) + 1);
    }
    return m;
  }, [reservations, today]);

  const siteOrder = useMemo(() => new Map(sites.map((s) => [s.id, s.order])), [sites]);
  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return rooms
      .filter(
        (r) =>
          (site === 'all' || r.siteId === site) &&
          (type === 'all' || r.type === type) &&
          (status === 'all' || r.status === status) &&
          (!kw || `${r.name} ${siteMap.get(r.siteId)?.name ?? ''} ${r.description ?? ''}`.toLowerCase().includes(kw)),
      )
      .sort((a, b) => (siteOrder.get(a.siteId) ?? 0) - (siteOrder.get(b.siteId) ?? 0) || a.order - b.order);
  }, [rooms, q, site, type, status, siteMap, siteOrder]);

  const remove = async (room: Room) => {
    const count = upcoming.get(room.id) ?? 0;
    if (count) {
      toast.error('削除できません', `今後の予約が${count}件あります。利用停止にしてください。`);
      return;
    }
    await confirmDialog({
      title: `「${siteMap.get(room.siteId)?.name ?? ''} ${room.name}」を削除しますか？`,
      message: '元に戻せません。過去の予約履歴は残ります。一時的に止める場合は「利用停止」にしてください。',
      confirmLabel: '削除する',
      busyLabel: '削除しています…',
      danger: true,
      onConfirm: async () => {
        const r = await request(() => deleteRoom(room.id));
        if (r.ok) toast.success('会議室を削除しました', room.name);
        else toast.error('削除できませんでした', r.error);
      },
    });
  };

  const exportCsv = () => {
    downloadCsv(
      'rooms.csv',
      toCsv(list, [
        { header: '会議室ID', value: (r) => r.id },
        { header: '拠点', value: (r) => siteMap.get(r.siteId)?.name ?? '' },
        { header: '会議室名', value: (r) => r.name },
        { header: '種別', value: (r) => ROOM_TYPE_LABEL[r.type] },
        { header: '階', value: (r) => r.floor },
        { header: '定員', value: (r) => r.capacity },
        { header: '広さ(㎡)', value: (r) => r.area },
        { header: '設備', value: (r) => r.equipmentIds.map((id) => eqMap.get(id)?.name ?? id).join('、') },
        { header: '承認', value: (r) => (r.requiresApproval ? '必要' : '不要') },
        { header: '状態', value: (r) => (r.status === 'active' ? '利用可' : '利用停止') },
      ]),
    );
    toast.success('CSVをダウンロードしました', `${list.length}室`);
  };

  const filtered = q || site !== 'all' || type !== 'all' || status !== 'all';

  return (
    <div className="page">
      <AdminHeader
        title="会議室マスタ"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!list.length}>
              <Download /> CSV出力
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setParams({ new: '1' }, { replace: true })} data-testid="add-room">
              <Plus /> 会議室を追加
            </button>
          </>
        }
      />
      <div className="card">
        <div className="admin-toolbar">
          <div className="field" style={{ flex: '1 1 220px' }}>
            <span className="field-label">キーワード</span>
            <div className="input-group">
              <Search />
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="会議室名・説明" aria-label="キーワード" />
            </div>
          </div>
          <div className="field">
            <span className="field-label">拠点</span>
            <select className="select" value={site} onChange={(e) => setSite(e.target.value)} aria-label="拠点">
              <option value="all">すべて</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">種別</span>
            <select className="select" value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="種別">
              <option value="all">すべて</option>
              {ROOM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ROOM_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">状態</span>
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="状態">
              <option value="all">すべて</option>
              <option value="active">利用可</option>
              <option value="suspended">利用停止</option>
            </select>
          </div>
          {filtered && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginBottom: 2 }}
              onClick={() => {
                setQ('');
                setSite('all');
                setType('all');
                setStatus('all');
              }}
            >
              <RotateCcw /> 条件をクリア
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <Empty title="条件に合う会議室はありません" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>会議室</th>
                  <th>種別</th>
                  <th className="right">定員</th>
                  <th className="right">広さ</th>
                  <th>設備</th>
                  <th>承認</th>
                  <th>状態</th>
                  <th className="right">今後の予約</th>
                  <th className="right">操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((room) => (
                  <tr key={room.id} data-testid={`room-row-${room.id}`}>
                    <td>
                      <div className="cell-room">
                        <RoomImage room={room} className="thumb" label="" sizes="96px" />
                        <div>
                          <Link to={`/rooms/${room.id}`} className="cell-title">
                            {room.name}
                          </Link>
                          <div className="muted text-xs">
                            {siteMap.get(room.siteId)?.name}・{room.floor}階
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap">{ROOM_TYPE_LABEL[room.type]}</td>
                    <td className="right num">{room.capacity}名</td>
                    <td className="right num nowrap">{room.area}㎡</td>
                    <td>
                      <div className="eq-icons">
                        {[...room.equipmentIds]
                          .sort((a, b) => (eqMap.get(a)?.order ?? 99) - (eqMap.get(b)?.order ?? 99))
                          .map((id) => {
                            const eq = eqMap.get(id);
                            if (!eq) return null;
                            const note = room.equipmentNotes?.[id];
                            return (
                              <span key={id} className="eq-icon" title={note ? `${eq.name}（${note}）` : eq.name}>
                                <EquipmentIcon icon={eq.icon} />
                                <span className="sr-only">{eq.name}</span>
                              </span>
                            );
                          })}
                      </div>
                    </td>
                    <td>{room.requiresApproval ? <span className="badge badge-warning">必要</span> : <span className="muted text-sm">不要</span>}</td>
                    <td>{room.status === 'active' ? <span className="badge badge-success">利用可</span> : <span className="badge badge-neutral">利用停止</span>}</td>
                    <td className="right num">{(upcoming.get(room.id) ?? 0).toLocaleString('ja-JP')}件</td>
                    <td className="right nowrap">
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          onClick={() => setParams({ edit: room.id }, { replace: true })}
                          aria-label={`${room.name}を編集`}
                          title="編集"
                        >
                          <Pencil />
                        </button>
                        <button type="button" className="icon-btn icon-btn-sm" onClick={() => void remove(room)} aria-label={`${room.name}を削除`} title="削除">
                          <Trash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">
          <span>
            {list.length}室{filtered ? `（全${rooms.length}室中）` : ''}・利用停止 {rooms.filter((r) => r.status === 'suspended').length}室
          </span>
          <span>設備の種類は「<Link to="/admin/equipment">設備マスタ</Link>」で編集</span>
        </div>
      </div>
      {(creating || editing) && (
        <RoomForm
          key={editing?.id ?? 'new'}
          initial={editing}
          defaultSite={site === 'all' ? sites[0]?.id ?? '' : site}
          equipment={equipment}
          onClose={closeForm}
        />
      )}
    </div>
  );
}

interface FormState {
  siteId: string;
  name: string;
  type: RoomType;
  capacity: string;
  floor: string;
  area: string;
  equipmentIds: string[];
  equipmentNotes: Record<string, string>;
  description: string;
  photo?: string;
  requiresApproval: boolean;
  status: Room['status'];
}

function toForm(room: Room | undefined, siteId: string): FormState {
  return {
    siteId: room?.siteId ?? siteId,
    name: room?.name ?? '',
    type: room?.type ?? 'meeting',
    capacity: String(room?.capacity ?? 6),
    floor: String(room?.floor ?? 1),
    area: String(room?.area ?? 20),
    equipmentIds: room?.equipmentIds ?? [],
    equipmentNotes: room?.equipmentNotes ?? {},
    description: room?.description ?? '',
    photo: room?.photo,
    requiresApproval: room?.requiresApproval ?? false,
    status: room?.status ?? 'active',
  };
}

function intIn(v: string, min: number, max: number): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

function RoomForm({ initial, defaultSite, equipment, onClose }: { initial?: Room; defaultSite: string; equipment: Equipment[]; onClose: () => void }) {
  const sites = useSortedSites();
  const [f, setF] = useState<FormState>(() => toForm(initial, defaultSite));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [busy, setBusy] = useState(false);
  const [saving, run] = useBusy();
  const fileRef = useRef<HTMLInputElement>(null);
  const patch = (p: Partial<FormState>) => setF((x) => ({ ...x, ...p }));
  const sortedEq = [...equipment].sort((a, b) => a.order - b.order);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      patch({ photo: await resizeImage(file) });
    } catch (e) {
      toast.error('写真を登録できませんでした', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const errs: typeof errors = {};
    const capacity = intIn(f.capacity, 1, 500);
    const floor = intIn(f.floor, -9, 99);
    const area = intIn(f.area, 1, 5000);
    if (!f.siteId) errs.siteId = '拠点を選択してください';
    if (!f.name.trim()) errs.name = '会議室名を入力してください';
    else if (f.name.trim().length > 30) errs.name = '30文字以内で入力してください';
    if (capacity === null) errs.capacity = '1〜500の整数で入力してください';
    if (floor === null) errs.floor = '-9〜99の整数で入力してください';
    if (area === null) errs.area = '1〜5000の整数で入力してください';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const notes = Object.fromEntries(
      Object.entries(f.equipmentNotes)
        .map(([k, v]) => [k, v.trim()] as const)
        .filter(([k, v]) => v && f.equipmentIds.includes(k)),
    );
    const room: Room = {
      id: initial?.id ?? newId('room'),
      siteId: f.siteId,
      name: f.name.trim(),
      type: f.type,
      capacity: capacity!,
      floor: floor!,
      area: area!,
      equipmentIds: f.equipmentIds,
      equipmentNotes: Object.keys(notes).length ? notes : undefined,
      requiresApproval: f.requiresApproval,
      status: f.status,
      description: f.description.trim() || undefined,
      photo: f.photo,
      order: initial?.order ?? 0,
    };
    const res = await run('save', () => saveRoom(room));
    if (!res) return;
    if (!res.ok) {
      setErrors({ name: res.error });
      return;
    }
    toast.success(initial ? '会議室を更新しました' : '会議室を追加しました', `${sites.find((s) => s.id === room.siteId)?.name ?? ''} ${room.name}`);
    onClose();
  };

  return (
    <Modal
      open
      size="lg"
      persistent
      title={initial ? '会議室を編集' : '会議室を追加'}
      onClose={saving ? () => undefined : onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={!!saving}>
            キャンセル
          </button>
          <Button type="submit" form="room-form" className="btn btn-primary" disabled={busy} busy={!!saving} busyLabel={initial ? '保存しています…' : '追加しています…'}>
            {initial ? '保存する' : '追加する'}
          </Button>
        </>
      }
    >
      <form id="room-form" className="form-stack" onSubmit={(e) => void submit(e)} aria-busy={!!saving} noValidate>
        <div className="form-cols">
          <Field label="拠点" required error={errors.siteId} htmlFor="rf-site">
            <select id="rf-site" className="select" value={f.siteId} onChange={(e) => patch({ siteId: e.target.value })}>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="会議室名" required error={errors.name} htmlFor="rf-name">
            <input id="rf-name" className="input" value={f.name} maxLength={40} onChange={(e) => patch({ name: e.target.value })} placeholder="例: 会議室D" data-autofocus />
          </Field>
          <Field label="種別" required htmlFor="rf-type">
            <select id="rf-type" className="select" value={f.type} onChange={(e) => patch({ type: e.target.value as RoomType })}>
              {ROOM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ROOM_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <div className="form-cols form-cols-3" style={{ gap: 10 }}>
            <Field label="定員（名）" required error={errors.capacity} htmlFor="rf-cap">
              <input id="rf-cap" className="input" type="number" inputMode="numeric" min={1} max={500} value={f.capacity} onChange={(e) => patch({ capacity: e.target.value })} />
            </Field>
            <Field label="階" required error={errors.floor} htmlFor="rf-floor">
              <input id="rf-floor" className="input" type="number" inputMode="numeric" min={-9} max={99} value={f.floor} onChange={(e) => patch({ floor: e.target.value })} />
            </Field>
            <Field label="広さ（㎡）" required error={errors.area} htmlFor="rf-area">
              <input id="rf-area" className="input" type="number" inputMode="numeric" min={1} value={f.area} onChange={(e) => patch({ area: e.target.value })} />
            </Field>
          </div>
        </div>

        <h3 className="form-section-title">設備</h3>
        <div className="eq-check-grid">
          {sortedEq.map((eq) => {
            const on = f.equipmentIds.includes(eq.id);
            return (
              <div key={eq.id} className={`eq-check ${on ? 'on' : ''}`}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => patch({ equipmentIds: e.target.checked ? [...f.equipmentIds, eq.id] : f.equipmentIds.filter((x) => x !== eq.id) })}
                  />
                  <EquipmentIcon icon={eq.icon} size={15} />
                  {eq.name}
                </label>
                {on && (
                  <input
                    className="input input-sm"
                    value={f.equipmentNotes[eq.id] ?? ''}
                    onChange={(e) => patch({ equipmentNotes: { ...f.equipmentNotes, [eq.id]: e.target.value } })}
                    placeholder="補足（任意）例: 65インチ"
                    aria-label={`${eq.name}の補足`}
                    maxLength={30}
                  />
                )}
              </div>
            );
          })}
        </div>

        <h3 className="form-section-title">写真・説明</h3>
        <div className="photo-field">
          <div className="photo-preview">
            <RoomImage room={{ id: initial?.id ?? 'new-room', type: f.type, photo: f.photo, name: f.name || '会議室' }} label="写真のプレビュー" />
          </div>
          <div className="photo-actions">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickPhoto(e.target.files?.[0])} data-testid="room-photo-input" />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
              <ImagePlus /> {f.photo ? '写真を変更' : '写真をアップロード'}
            </button>
            {f.photo && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => patch({ photo: undefined })}>
                <Trash2 /> 写真を削除
              </button>
            )}
            <p className="muted text-xs" style={{ margin: 0, maxWidth: 300 }}>
              写真がない場合は種別ごとの標準写真を表示します。画像は縮小して保存します。
            </p>
          </div>
        </div>
        <Field label="説明" help="施設一覧と詳細ページに表示" htmlFor="rf-desc">
          <textarea id="rf-desc" className="textarea" rows={3} maxLength={400} value={f.description} onChange={(e) => patch({ description: e.target.value })} />
        </Field>

        <h3 className="form-section-title">予約の設定</h3>
        <div className="form-cols">
          <div className="field">
            <span className="field-label">承認</span>
            <label className="switch">
              <input type="checkbox" checked={f.requiresApproval} onChange={(e) => patch({ requiresApproval: e.target.checked })} />
              <span className="switch-track" />
              <span className="text-sm">{f.requiresApproval ? '予約に管理者の承認が必要' : '承認不要（すぐに確定）'}</span>
            </label>
          </div>
          <div className="field">
            <span className="field-label">状態</span>
            <div className="row" style={{ gap: 16, minHeight: 36 }}>
              <label className="radio">
                <input type="radio" name="rf-status" checked={f.status === 'active'} onChange={() => patch({ status: 'active' })} />
                利用可
              </label>
              <label className="radio">
                <input type="radio" name="rf-status" checked={f.status === 'suspended'} onChange={() => patch({ status: 'suspended' })} />
                利用停止
              </label>
            </div>
          </div>
        </div>
        {f.status === 'suspended' && (
          <div className="inline-note">
            <CircleAlert />
            <span>新しい予約ができなくなります。入っている予約は残ります。日時を決めて止める場合は「利用停止設定」を使います。</span>
          </div>
        )}
      </form>
    </Modal>
  );
}
