import { ShieldAlert } from 'lucide-react';
import { Outlet } from 'react-router';
import { useIsAdmin } from '../../store/hooks';

/** 管理者のみアクセス可能なページのガード */
export function AdminGuard() {
  const isAdmin = useIsAdmin();
  if (!isAdmin) {
    return (
      <div className="page">
        <div className="card">
          <div className="empty" style={{ padding: '60px 20px' }}>
            <ShieldAlert aria-hidden="true" />
            <div className="empty-title">このページは管理者のみ利用できます</div>
            <div className="text-sm">右上のメニューから管理者に切り替えてください。</div>
          </div>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
