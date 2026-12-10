import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useDepartmentMap } from '../../store/hooks';
import { switchUser, useAppStore } from '../../store/store';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { toast } from '../ui/toast';

/** デモ用: ログイン利用者の切り替え */
export function UserSwitchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const deps = useDepartmentMap();
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const groups = useMemo(() => {
    const nq = q.trim();
    const list = users.filter((u) => u.active && (!nq || `${u.name}${u.kana}${deps.get(u.departmentId)?.name ?? ''}`.includes(nq)));
    return [
      { label: '管理者', users: list.filter((u) => u.role === 'admin') },
      { label: '一般利用者', users: list.filter((u) => u.role === 'user') },
    ];
  }, [users, deps, q]);

  const pick = (id: string) => {
    const u = users.find((x) => x.id === id);
    switchUser(id);
    onClose();
    setQ('');
    if (u) toast.success(`${u.name} さんに切り替えました`, u.role === 'admin' ? '管理者メニューが利用できます' : '一般利用者として操作できます');
    if (u?.role !== 'admin' && location.pathname.startsWith('/admin')) navigate('/');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="利用者を切り替える"
      description="デモ環境のため、ログインの代わりに利用者を選んで操作を確認できます。承認フローは「一般利用者」で予約 →「管理者」で承認、の順に試せます。"
    >
      <div className="input-group" style={{ marginBottom: 12 }}>
        <Search />
        <input className="input" placeholder="氏名・部署で絞り込み" value={q} onChange={(e) => setQ(e.target.value)} data-autofocus aria-label="氏名・部署で絞り込み" />
      </div>
      {groups.map((g) =>
        g.users.length ? (
          <div key={g.label} style={{ marginBottom: 12 }}>
            <div className="menu-label">{g.label}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
              {g.users.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  className="menu-item"
                  style={{ border: '1px solid var(--c-border)', background: u.id === currentUserId ? 'var(--c-brand-50)' : '#fff' }}
                  onClick={() => pick(u.id)}
                  data-testid={`user-option-${u.id}`}
                >
                  <Avatar user={u} size="sm" />
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: 'block', fontWeight: 600 }}>{u.name}</span>
                    <span className="muted text-xs">{deps.get(u.departmentId)?.name}</span>
                  </span>
                  {u.id === currentUserId && <Check style={{ color: 'var(--c-brand-600)' }} />}
                </button>
              ))}
            </div>
          </div>
        ) : null,
      )}
    </Modal>
  );
}
