import {
  Building2,
  CalendarCheck,
  CalendarPlus,
  ChartColumn,
  ChartPie,
  CircleHelp,
  ClipboardList,
  DoorOpen,
  FileText,
  History,
  House,
  LayoutDashboard,
  Megaphone,
  Monitor,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { useIsAdmin, usePendingCount } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import type { ComponentType, ReactNode } from 'react';

interface Item {
  to: string;
  label: string;
  icon: ComponentType<{ 'aria-hidden'?: boolean }>;
  end?: boolean;
  /** 追加でアクティブ扱いにするパス */
  also?: string[];
  badge?: ReactNode;
}

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const isAdmin = useIsAdmin();
  const pending = usePendingCount();
  const storageMode = useAppStore((s) => s.storageMode);
  const location = useLocation();

  const main: Item[] = [
    { to: '/', label: 'ホーム', icon: House, end: true },
    { to: '/search', label: '会議室を予約', icon: CalendarPlus, also: ['/reserve'] },
    { to: '/reservations', label: '予約の確認・変更', icon: CalendarCheck },
    { to: '/facilities', label: '施設一覧', icon: Building2, also: ['/rooms'] },
    { to: '/calendar', label: '利用状況', icon: ChartColumn, also: isAdmin ? [] : ['/reports'] },
    { to: '/notices', label: 'お知らせ', icon: Megaphone },
    { to: '/guide', label: '利用ガイド', icon: CircleHelp },
  ];
  const admin: Item[] = [
    { to: '/admin', label: 'ダッシュボード', icon: LayoutDashboard, end: true },
    { to: '/admin/reservations', label: '予約管理', icon: ClipboardList },
    { to: '/admin/approvals', label: '承認管理', icon: ShieldCheck, badge: pending > 0 ? <span className="nav-badge">{pending}</span> : null },
    { to: '/admin/rooms', label: '会議室マスタ', icon: DoorOpen },
    { to: '/admin/equipment', label: '設備マスタ', icon: Monitor },
    { to: '/admin/users', label: '利用者管理', icon: Users },
    { to: '/admin/blocks', label: '利用停止設定', icon: Wrench },
    { to: '/admin/notices', label: 'お知らせ管理', icon: FileText },
    { to: '/reports', label: '利用レポート', icon: ChartPie },
    { to: '/admin/logs', label: '操作ログ', icon: History },
    { to: '/admin/settings', label: '各種設定', icon: Settings },
  ];

  const renderItem = (item: Item) => {
    const Icon = item.icon;
    const alsoActive = item.also?.some((p) => location.pathname.startsWith(p));
    return (
      <li key={item.to}>
        <NavLink
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) => `nav-link ${isActive || alsoActive ? 'active' : ''}`}
        >
          <Icon aria-hidden />
          <span>{item.label}</span>
          {item.badge}
        </NavLink>
      </li>
    );
  };

  return (
    <aside className="sidebar" data-open={open} aria-label="メインメニュー" id="app-sidebar">
      <nav className="nav-section">
        <ul>{main.map(renderItem)}</ul>
      </nav>
      {isAdmin && (
        <nav className="nav-section" aria-label="管理者メニュー">
          <div className="nav-heading">管理者メニュー</div>
          <ul>{admin.map(renderItem)}</ul>
        </nav>
      )}
      <div className="sidebar-foot">
        <strong>デモ環境</strong>
        <div style={{ marginTop: 4 }}>
          {storageMode === 'indexeddb'
            ? 'データはこのブラウザ内に保存されます。'
            : 'ブラウザの保存領域が使えないため、再読み込みでデータが元に戻ります。'}
        </div>
      </div>
    </aside>
  );
}
