import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import { confirmDialog } from '../../components/ui/confirm';
import { Empty } from '../../components/ui/Empty';
import { EquipmentIcon } from '../../components/ui/EquipmentIcon';
import { EQUIPMENT_ICON_OPTIONS } from '../../components/ui/equipmentIconOptions';
import { Field } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../components/ui/toast';
import { newId } from '../../domain/id';
import type { Equipment, EquipmentIcon as IconName } from '../../domain/types';
import { request, useBusy } from '../../store/network';
import { deleteEquipment, reorderEquipment, saveEquipment, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

export default function AdminEquipment() {
  const equipment = useAppStore((s) => s.equipment);
  const rooms = useAppStore((s) => s.rooms);
  const [params, setParams] = useSearchParams();
  const list = useMemo(() => [...equipment].sort((a, b) => a.order - b.order), [equipment]);
  const usage = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rooms) for (const id of r.equipmentIds) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [rooms]);

  const editId = params.get('edit');
  const creating = params.get('new') === '1';
  const editing = editId ? equipment.find((e) => e.id === editId) : undefined;
  const close = () => setParams({}, { replace: true });

  const move = (index: number, dir: -1 | 1) => {
    const ids = list.map((e) => e.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    reorderEquipment(ids);
  };

  const [busy, run] = useBusy();
  const toggleFilter = async (eq: Equipment, on: boolean) => {
    const res = await run(eq.id, () => saveEquipment({ ...eq, filterable: on, filterLabel: eq.filterLabel || `${eq.name}あり` }));
    if (!res) return;
    if (res.ok) toast.success(on ? `「${eq.name}」を検索条件に表示しました` : `「${eq.name}」を検索条件から外しました`);
    else toast.error('変更できませんでした', res.error);
  };

  const remove = async (eq: Equipment) => {
    const n = usage.get(eq.id) ?? 0;
    await confirmDialog({
      title: `設備「${eq.name}」を削除しますか？`,
      message: n ? `${n}室の設備情報からも消えます。元に戻せません。` : '元に戻せません。',
      confirmLabel: '削除する',
      busyLabel: '削除しています…',
      danger: true,
      onConfirm: async () => {
        const r = await request(() => deleteEquipment(eq.id));
        if (r.ok) toast.success('設備を削除しました', r.value ? `${r.value}室から削除` : undefined);
        else toast.error('削除できませんでした', r.error);
      },
    });
  };

  return (
    <div className="page">
      <AdminHeader
        title="設備マスタ"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setParams({ new: '1' }, { replace: true })}>
            <Plus /> 設備を追加
          </button>
        }
      />
      <div className="card">
        {list.length === 0 ? (
          <Empty title="設備はまだありません" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 84 }}>表示順</th>
                  <th>設備名</th>
                  <th>検索条件に表示</th>
                  <th className="right">設置会議室</th>
                  <th className="right">操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((eq, i) => (
                  <tr key={eq.id} data-testid={`eq-row-${eq.id}`}>
                    <td>
                      <div className="row" style={{ gap: 2 }}>
                        <button type="button" className="icon-btn icon-btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`${eq.name}を上へ`} title="上へ">
                          <ArrowUp />
                        </button>
                        <button type="button" className="icon-btn icon-btn-sm" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`${eq.name}を下へ`} title="下へ">
                          <ArrowDown />
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 10 }}>
                        <span className="eq-icon">
                          <EquipmentIcon icon={eq.icon} />
                        </span>
                        <span className="cell-title">{eq.name}</span>
                      </div>
                    </td>
                    <td>
                      <label className="switch" aria-busy={busy === eq.id}>
                        <input
                          type="checkbox"
                          checked={eq.filterable}
                          disabled={busy === eq.id}
                          onChange={(e) => void toggleFilter(eq, e.target.checked)}
                          aria-label={`${eq.name}を検索条件に表示`}
                        />
                        <span className="switch-track" />
                        <span className={`text-sm ${eq.filterable ? '' : 'muted'}`}>{busy === eq.id ? '保存中…' : eq.filterable ? `「${eq.filterLabel || eq.name}」` : '表示しない'}</span>
                      </label>
                    </td>
                    <td className="right num">
                      {usage.get(eq.id) ? (
                        <Link to={`/facilities?view=list`} title="施設一覧で確認">
                          {usage.get(eq.id)}室
                        </Link>
                      ) : (
                        <span className="muted">0室</span>
                      )}
                    </td>
                    <td className="right nowrap">
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        <button type="button" className="icon-btn icon-btn-sm" onClick={() => setParams({ edit: eq.id }, { replace: true })} aria-label={`${eq.name}を編集`} title="編集">
                          <Pencil />
                        </button>
                        <button type="button" className="icon-btn icon-btn-sm" onClick={() => void remove(eq)} aria-label={`${eq.name}を削除`} title="削除">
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
          <span>{list.length}種類・検索条件に表示 {list.filter((e) => e.filterable).length}種類</span>
          <span>会議室ごとの設備は「<Link to="/admin/rooms">会議室マスタ</Link>」で設定</span>
        </div>
      </div>
      {(creating || editing) && <EquipmentForm key={editing?.id ?? 'new'} initial={editing} onClose={close} />}
    </div>
  );
}

function EquipmentForm({ initial, onClose }: { initial?: Equipment; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState<IconName>(initial?.icon ?? 'other');
  const [filterable, setFilterable] = useState(initial?.filterable ?? false);
  const [filterLabel, setFilterLabel] = useState(initial?.filterLabel ?? '');
  const [error, setError] = useState<string>();
  const [saving, run] = useBusy();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const n = name.trim();
    if (!n) return setError('設備名を入力してください');
    if (n.length > 24) return setError('24文字以内で入力してください');
    const res = await run('save', () =>
      saveEquipment({
        id: initial?.id ?? newId('eq'),
        name: n,
        icon,
        filterable,
        filterLabel: filterLabel.trim() || (filterable ? `${n}あり` : undefined),
        order: initial?.order ?? 0,
      }),
    );
    if (!res) return;
    if (!res.ok) return setError(res.error);
    toast.success(initial ? '設備を更新しました' : '設備を追加しました', n);
    onClose();
  };

  return (
    <Modal
      open
      persistent
      title={initial ? '設備を編集' : '設備を追加'}
      onClose={saving ? () => undefined : onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={!!saving}>
            キャンセル
          </button>
          <Button type="submit" form="eq-form" className="btn btn-primary" busy={!!saving} busyLabel={initial ? '保存しています…' : '追加しています…'}>
            {initial ? '保存する' : '追加する'}
          </Button>
        </>
      }
    >
      <form id="eq-form" className="form-stack" onSubmit={(e) => void submit(e)} aria-busy={!!saving} noValidate>
        <Field label="設備名" required error={error} htmlFor="eq-name">
          <input id="eq-name" className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="例: 書画カメラ" data-autofocus />
        </Field>
        <div className="field">
          <span className="field-label" id="eq-icon-label">
            アイコン
          </span>
          <div className="icon-picker" role="group" aria-labelledby="eq-icon-label">
            {EQUIPMENT_ICON_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={icon === o.value} onClick={() => setIcon(o.value)} title={o.label} aria-label={o.label}>
                <EquipmentIcon icon={o.value} size={18} />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label">空室検索</span>
          <label className="switch">
            <input type="checkbox" checked={filterable} onChange={(e) => setFilterable(e.target.checked)} />
            <span className="switch-track" />
            <span className="text-sm">空室検索の設備条件に表示する</span>
          </label>
        </div>
        {filterable && (
          <Field label="検索条件での表示名" help="空欄なら「設備名＋あり」" htmlFor="eq-filter-label">
            <input id="eq-filter-label" className="input" value={filterLabel} maxLength={30} onChange={(e) => setFilterLabel(e.target.value)} placeholder={`${name.trim() || '設備名'}あり`} />
          </Field>
        )}
      </form>
    </Modal>
  );
}
