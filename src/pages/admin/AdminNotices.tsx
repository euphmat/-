import { Eye, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { confirmDialog } from '../../components/ui/confirm';
import { DatePicker } from '../../components/ui/DatePicker';
import { Empty } from '../../components/ui/Empty';
import { Field } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../components/ui/toast';
import { newId } from '../../domain/id';
import { formatDate, toDateStr } from '../../domain/time';
import { NOTICE_CATEGORY_LABEL, type Notice, type NoticeCategory } from '../../domain/types';
import { useNow, useUserMap } from '../../store/hooks';
import { deleteNotice, saveNotice, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

const CATEGORY_CLASS: Record<NoticeCategory, string> = {
  important: 'badge-danger',
  info: 'badge-info',
  maintenance: 'badge-warning',
};
const CATEGORIES: NoticeCategory[] = ['info', 'important', 'maintenance'];

export default function AdminNotices() {
  const notices = useAppStore((s) => s.notices);
  const users = useAppStore((s) => s.users);
  const reads = useAppStore((s) => s.noticeReads);
  const userMap = useUserMap();
  const today = toDateStr(useNow());
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'all' | NoticeCategory>('all');

  const editId = params.get('edit');
  const creating = params.get('new') === '1';
  const editing = editId ? notices.find((n) => n.id === editId) : undefined;
  const close = () => setParams({}, { replace: true });

  const activeUsers = useMemo(() => users.filter((u) => u.active), [users]);
  const readCount = (id: string) => activeUsers.filter((u) => reads[u.id]?.includes(id)).length;

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return notices
      .filter((n) => (cat === 'all' || n.category === cat) && (!kw || `${n.title}${n.body}`.toLowerCase().includes(kw)))
      .sort((a, b) => Number(b.date > today) - Number(a.date > today) || Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date));
  }, [notices, q, cat, today]);

  const remove = async (n: Notice) => {
    const res = await confirmDialog({ title: `「${n.title}」を削除しますか？`, message: '削除したお知らせは元に戻せません。', confirmLabel: '削除する', danger: true });
    if (!res.confirmed) return;
    const r = deleteNotice(n.id);
    if (r.ok) toast.success('お知らせを削除しました');
    else toast.error('削除できませんでした', r.error);
  };

  return (
    <div className="page">
      <AdminHeader
        title="お知らせ管理"
        desc="ホーム画面と「お知らせ」に表示する案内を作成します。掲載日を未来の日付にすると、その日から表示されます（予約掲載）。"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setParams({ new: '1' }, { replace: true })}>
            <Plus /> お知らせを作成
          </button>
        }
      />
      <div className="card">
        <div className="admin-toolbar">
          <div className="field" style={{ flex: '1 1 240px' }}>
            <span className="field-label">キーワード</span>
            <div className="input-group">
              <Search />
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="タイトル・本文" aria-label="キーワード" />
            </div>
          </div>
          <div className="field">
            <span className="field-label">区分</span>
            <div className="row-wrap" style={{ gap: 6 }}>
              {(['all', ...CATEGORIES] as const).map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                  {c === 'all' ? 'すべて' : NOTICE_CATEGORY_LABEL[c]}
                </button>
              ))}
            </div>
          </div>
        </div>
        {list.length === 0 ? (
          <Empty title="お知らせがありません" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>掲載日</th>
                  <th>区分</th>
                  <th>タイトル</th>
                  <th>掲載者</th>
                  <th>状態</th>
                  <th className="right">既読</th>
                  <th className="right">操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((n) => {
                  const scheduled = n.date > today;
                  const read = readCount(n.id);
                  return (
                    <tr key={n.id} data-testid={`notice-row-${n.id}`}>
                      <td className="num nowrap">{formatDate(n.date)}</td>
                      <td>
                        <span className={`badge ${CATEGORY_CLASS[n.category]}`}>{NOTICE_CATEGORY_LABEL[n.category]}</span>
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                          {n.pinned && <Pin size={14} style={{ color: 'var(--c-brand-600)' }} aria-label="固定表示" />}
                          <span className="cell-title">{n.title}</span>
                        </div>
                        <div className="muted text-xs truncate" style={{ maxWidth: 460 }}>{n.body.replace(/\n/g, ' ')}</div>
                      </td>
                      <td className="nowrap">{userMap.get(n.createdBy)?.name ?? '—'}</td>
                      <td className="nowrap">{scheduled ? <span className="badge badge-neutral">予約掲載</span> : <span className="badge badge-success">公開中</span>}</td>
                      <td className="right num nowrap">{scheduled ? '—' : `${read}/${activeUsers.length}名`}</td>
                      <td className="right nowrap">
                        <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                          {!scheduled && (
                            <Link to={`/notices/${n.id}`} className="icon-btn icon-btn-sm" aria-label={`${n.title}を表示`} title="利用者の画面で表示">
                              <Eye />
                            </Link>
                          )}
                          <button type="button" className="icon-btn icon-btn-sm" onClick={() => setParams({ edit: n.id }, { replace: true })} aria-label={`${n.title}を編集`} title="編集">
                            <Pencil />
                          </button>
                          <button type="button" className="icon-btn icon-btn-sm" onClick={() => void remove(n)} aria-label={`${n.title}を削除`} title="削除">
                            <Trash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">
          <span>
            {list.length}件・公開中 {notices.filter((n) => n.date <= today).length}件・予約掲載 {notices.filter((n) => n.date > today).length}件
          </span>
        </div>
      </div>
      {(creating || editing) && <NoticeForm key={editing?.id ?? 'new'} initial={editing} today={today} onClose={close} />}
    </div>
  );
}

function NoticeForm({ initial, today, onClose }: { initial?: Notice; today: string; onClose: () => void }) {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const [f, setF] = useState({
    category: initial?.category ?? ('info' as NoticeCategory),
    title: initial?.title ?? '',
    body: initial?.body ?? '',
    date: initial?.date ?? today,
    pinned: initial?.pinned ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!f.title.trim()) errs.title = 'タイトルを入力してください';
    if (!f.body.trim()) errs.body = '本文を入力してください';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const res = saveNotice({
      id: initial?.id ?? newId('ntc'),
      category: f.category,
      title: f.title.trim(),
      body: f.body.trim(),
      date: f.date,
      pinned: f.pinned,
      createdBy: initial?.createdBy ?? currentUserId,
    });
    if (!res.ok) return setErrors({ title: res.error });
    toast.success(initial ? 'お知らせを更新しました' : f.date > today ? 'お知らせを予約掲載しました' : 'お知らせを掲載しました', f.date > today ? `${formatDate(f.date)}から表示されます` : f.title.trim());
    onClose();
  };

  return (
    <Modal
      open
      persistent
      size="lg"
      title={initial ? 'お知らせを編集' : 'お知らせを作成'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" form="notice-form" className="btn btn-primary">
            {initial ? '保存する' : f.date > today ? '予約掲載する' : '掲載する'}
          </button>
        </>
      }
    >
      <form id="notice-form" className="form-stack" onSubmit={submit} noValidate>
        <div className="form-cols">
          <div className="field">
            <span className="field-label">区分</span>
            <div className="segmented" role="group" aria-label="区分">
              {CATEGORIES.map((c) => (
                <button key={c} type="button" aria-pressed={f.category === c} onClick={() => patch({ category: c })}>
                  {NOTICE_CATEGORY_LABEL[c]}
                </button>
              ))}
            </div>
          </div>
          <Field label="掲載日" help={f.date > today ? '指定した日からホームとお知らせに表示されます' : '今日以前の日付はすぐに表示されます'}>
            <DatePicker value={f.date} onChange={(d) => patch({ date: d })} ariaLabel="掲載日" />
          </Field>
        </div>
        <Field label="タイトル" required error={errors.title} htmlFor="nf-title">
          <input id="nf-title" className="input" value={f.title} maxLength={60} onChange={(e) => patch({ title: e.target.value })} placeholder="例: 会議室の空調点検について" data-autofocus />
        </Field>
        <Field label="本文" required error={errors.body} htmlFor="nf-body" help={`${f.body.length}/1000文字・改行はそのまま表示されます`}>
          <textarea id="nf-body" className="textarea" rows={8} maxLength={1000} value={f.body} onChange={(e) => patch({ body: e.target.value })} />
        </Field>
        <label className="switch">
          <input type="checkbox" checked={f.pinned} onChange={(e) => patch({ pinned: e.target.checked })} />
          <span className="switch-track" />
          <span className="text-sm">一覧の先頭に固定表示する</span>
        </label>
      </form>
    </Modal>
  );
}
