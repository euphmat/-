import { Download, LogIn, Pencil, Plus, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Avatar } from '../../components/ui/Avatar';
import { Empty } from '../../components/ui/Empty';
import { Field } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { toast } from '../../components/ui/toast';
import { downloadCsv, toCsv } from '../../domain/csv';
import { newId } from '../../domain/id';
import type { User, UserRole } from '../../domain/types';
import { useDepartmentMap } from '../../store/hooks';
import { addDepartment, saveUser, switchUser, useAppStore } from '../../store/store';
import { AdminHeader } from './AdminHeader';

const PAGE = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminUsers() {
  const users = useAppStore((s) => s.users);
  const departments = useAppStore((s) => s.departments);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const deps = useDepartmentMap();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [dep, setDep] = useState('all');
  const [role, setRole] = useState<'all' | UserRole>('all');
  const [active, setActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  const editId = params.get('edit');
  const creating = params.get('new') === '1';
  const editing = editId ? users.find((u) => u.id === editId) : undefined;
  const close = () => setParams({}, { replace: true });

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase().replace(/\s/g, '');
    return users
      .filter(
        (u) =>
          (dep === 'all' || u.departmentId === dep) &&
          (role === 'all' || u.role === role) &&
          (active === 'all' || (active === 'active') === u.active) &&
          (!kw || `${u.name}${u.kana}${u.email}`.toLowerCase().replace(/\s/g, '').includes(kw)),
      )
      .sort((a, b) => Number(b.active) - Number(a.active) || a.kana.localeCompare(b.kana, 'ja'));
  }, [users, q, dep, role, active]);

  const pageCount = Math.max(1, Math.ceil(list.length / PAGE));
  const current = Math.min(page, pageCount);
  const items = list.slice((current - 1) * PAGE, current * PAGE);
  const filtered = q || dep !== 'all' || role !== 'all' || active !== 'all';
  const reset = () => {
    setQ('');
    setDep('all');
    setRole('all');
    setActive('all');
    setPage(1);
  };

  const actAs = (u: User) => {
    switchUser(u.id);
    toast.success(`${u.name} さんに切り替えました`, u.role === 'admin' ? '管理者メニューが利用できます' : '一般利用者として操作できます');
    if (u.role !== 'admin') navigate('/');
  };

  const exportCsv = () => {
    downloadCsv(
      'users.csv',
      toCsv(list, [
        { header: '利用者ID', value: (u) => u.id },
        { header: '氏名', value: (u) => u.name },
        { header: 'フリガナ', value: (u) => u.kana },
        { header: '部署', value: (u) => deps.get(u.departmentId)?.name ?? '' },
        { header: 'メールアドレス', value: (u) => u.email },
        { header: '権限', value: (u) => (u.role === 'admin' ? '管理者' : '一般') },
        { header: '状態', value: (u) => (u.active ? '有効' : '無効') },
      ]),
    );
    toast.success('CSVをダウンロードしました', `${list.length}名`);
  };

  return (
    <div className="page">
      <AdminHeader
        title="利用者管理"
        desc="システムを利用する社員と権限（管理者・一般）を管理します。退職などで利用しなくなった方は「無効」にします（予約履歴は残ります）。"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!list.length}>
              <Download /> CSV出力
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setParams({ new: '1' }, { replace: true })}>
              <Plus /> 利用者を追加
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
              <input
                className="input"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="氏名・フリガナ・メールアドレス"
                aria-label="キーワード"
              />
            </div>
          </div>
          <div className="field">
            <span className="field-label">部署</span>
            <select
              className="select"
              value={dep}
              onChange={(e) => {
                setDep(e.target.value);
                setPage(1);
              }}
              aria-label="部署"
            >
              <option value="all">すべて</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">権限</span>
            <select
              className="select"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as typeof role);
                setPage(1);
              }}
              aria-label="権限"
            >
              <option value="all">すべて</option>
              <option value="admin">管理者</option>
              <option value="user">一般</option>
            </select>
          </div>
          <div className="field">
            <span className="field-label">状態</span>
            <select
              className="select"
              value={active}
              onChange={(e) => {
                setActive(e.target.value as typeof active);
                setPage(1);
              }}
              aria-label="状態"
            >
              <option value="all">すべて</option>
              <option value="active">有効</option>
              <option value="inactive">無効</option>
            </select>
          </div>
          {filtered && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginBottom: 2 }} onClick={reset}>
              <RotateCcw /> 条件をクリア
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <Empty title="条件に一致する利用者がいません" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>氏名</th>
                  <th>部署</th>
                  <th>メールアドレス</th>
                  <th>権限</th>
                  <th>状態</th>
                  <th className="right">操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id} className={u.active ? '' : 'row-muted'} data-testid={`user-row-${u.id}`}>
                    <td>
                      <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                        <Avatar user={u} size="sm" />
                        <div>
                          <div className="cell-title">
                            {u.name}
                            {u.id === currentUserId && <span className="badge badge-info" style={{ marginLeft: 6 }}>操作中</span>}
                          </div>
                          <div className="muted text-xs">{u.kana}</div>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap">{deps.get(u.departmentId)?.name ?? '—'}</td>
                    <td className="text-sm">{u.email}</td>
                    <td>{u.role === 'admin' ? <span className="badge badge-info">管理者</span> : <span className="muted text-sm">一般</span>}</td>
                    <td>{u.active ? <span className="badge badge-success">有効</span> : <span className="badge badge-neutral">無効</span>}</td>
                    <td className="right nowrap">
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        {u.active && u.id !== currentUserId && (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => actAs(u)} title="デモ用：この利用者として操作します">
                            <LogIn /> この利用者で操作
                          </button>
                        )}
                        <button type="button" className="icon-btn icon-btn-sm" onClick={() => setParams({ edit: u.id }, { replace: true })} aria-label={`${u.name}を編集`} title="編集">
                          <Pencil />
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
            {list.length}名{filtered ? `（全${users.length}名中）` : ''}・管理者 {users.filter((u) => u.role === 'admin' && u.active).length}名
          </span>
          <Pagination page={current} pageCount={pageCount} onChange={setPage} />
        </div>
      </div>
      {(creating || editing) && <UserForm key={editing?.id ?? 'new'} initial={editing} onClose={close} />}
    </div>
  );
}

function UserForm({ initial, onClose }: { initial?: User; onClose: () => void }) {
  const departments = useAppStore((s) => s.departments);
  const [f, setF] = useState({
    name: initial?.name ?? '',
    kana: initial?.kana ?? '',
    departmentId: initial?.departmentId ?? departments[0]?.id ?? '',
    email: initial?.email ?? '',
    role: initial?.role ?? ('user' as UserRole),
    active: initial?.active ?? true,
  });
  const [newDep, setNewDep] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const addDep = () => {
    const res = addDepartment(newDep ?? '');
    if (!res.ok) {
      setErrors((e) => ({ ...e, departmentId: res.error }));
      return;
    }
    patch({ departmentId: res.value.id });
    setNewDep(null);
    setErrors((e) => ({ ...e, departmentId: '' }));
    toast.success('部署を追加しました', res.value.name);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!f.name.trim()) errs.name = '氏名を入力してください';
    if (!f.kana.trim()) errs.kana = 'フリガナを入力してください';
    else if (!/^[ァ-ヶー\s\u3000]+$/.test(f.kana.trim())) errs.kana = '全角カタカナで入力してください';
    if (!f.departmentId) errs.departmentId = '部署を選択してください';
    if (!EMAIL_RE.test(f.email.trim())) errs.email = 'メールアドレスの形式が正しくありません';
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    const res = saveUser({
      id: initial?.id ?? newId('u'),
      name: f.name.trim().replace(/\s+/g, ' '),
      kana: f.kana.trim().replace(/[\s\u3000]+/g, ' '),
      departmentId: f.departmentId,
      email: f.email.trim(),
      role: f.role,
      active: f.active,
    });
    if (!res.ok) {
      setErrors({ form: res.error });
      return;
    }
    toast.success(initial ? '利用者情報を更新しました' : '利用者を追加しました', res.value.name);
    onClose();
  };

  return (
    <Modal
      open
      persistent
      title={initial ? '利用者を編集' : '利用者を追加'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" form="user-form" className="btn btn-primary">
            {initial ? '保存する' : '追加する'}
          </button>
        </>
      }
    >
      <form id="user-form" className="form-stack" onSubmit={submit} noValidate>
        {errors.form && <div className="alert alert-danger">{errors.form}</div>}
        <div className="form-cols">
          <Field label="氏名" required error={errors.name} htmlFor="uf-name">
            <input id="uf-name" className="input" value={f.name} maxLength={30} onChange={(e) => patch({ name: e.target.value })} placeholder="例: 山田 太郎" data-autofocus />
          </Field>
          <Field label="フリガナ" required error={errors.kana} htmlFor="uf-kana">
            <input id="uf-kana" className="input" value={f.kana} maxLength={40} onChange={(e) => patch({ kana: e.target.value })} placeholder="例: ヤマダ タロウ" />
          </Field>
        </div>
        <Field label="部署" required error={errors.departmentId} htmlFor="uf-dep">
          {newDep === null ? (
            <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <select id="uf-dep" className="select" value={f.departmentId} onChange={(e) => patch({ departmentId: e.target.value })}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-secondary btn-sm nowrap" onClick={() => setNewDep('')}>
                <Plus /> 部署を追加
              </button>
            </div>
          ) : (
            <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <input
                id="uf-dep"
                className="input"
                value={newDep}
                maxLength={30}
                onChange={(e) => setNewDep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDep();
                  }
                }}
                placeholder="新しい部署名"
                autoFocus
              />
              <button type="button" className="btn btn-primary btn-sm nowrap" onClick={addDep}>
                追加
              </button>
              <button type="button" className="btn btn-ghost btn-sm nowrap" onClick={() => setNewDep(null)}>
                やめる
              </button>
            </div>
          )}
        </Field>
        <Field label="メールアドレス" required error={errors.email} htmlFor="uf-email" help="予約の通知先として表示されます（デモのため実際には送信されません）">
          <input id="uf-email" className="input" type="email" value={f.email} maxLength={80} onChange={(e) => patch({ email: e.target.value })} placeholder="taro.yamada@example.com" />
        </Field>
        <div className="form-cols">
          <div className="field">
            <span className="field-label">権限</span>
            <div className="row" style={{ gap: 16, minHeight: 36 }}>
              <label className="radio">
                <input type="radio" name="uf-role" checked={f.role === 'user'} onChange={() => patch({ role: 'user' })} />
                一般
              </label>
              <label className="radio">
                <input type="radio" name="uf-role" checked={f.role === 'admin'} onChange={() => patch({ role: 'admin' })} />
                管理者
              </label>
            </div>
          </div>
          <div className="field">
            <span className="field-label">状態</span>
            <label className="switch" style={{ minHeight: 36 }}>
              <input type="checkbox" checked={f.active} onChange={(e) => patch({ active: e.target.checked })} />
              <span className="switch-track" />
              <span className="text-sm">{f.active ? '有効（ログイン・予約できる）' : '無効（予約者として選べない）'}</span>
            </label>
          </div>
        </div>
        {f.role === 'admin' && (
          <p className="muted text-xs" style={{ margin: 0 }}>
            管理者は承認・マスタ管理・利用停止設定などの管理者メニューを利用でき、承認制の会議室も承認なしで予約できます。
          </p>
        )}
      </form>
    </Modal>
  );
}
