import { Bell, BellRing, CalendarCheck, CheckCheck, CircleHelp, Clock, LayoutGrid, LogOut, Menu, RefreshCw, Search, Settings, UserCog } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatRange, formatRelative, nowMinutes, toDateStr } from '../../domain/time';
import { useCurrentUser, useDepartmentMap, useNow, useRoomLabel, useUnreadCount } from '../../store/hooks';
import { markNotificationsRead, useAppStore } from '../../store/store';
import { BrandMark } from '../brand/BrandMark';
import { Avatar } from '../ui/Avatar';
import { Dropdown } from '../ui/Dropdown';
import { GlobalSearch } from './GlobalSearch';
import { UserSwitchModal } from './UserSwitchModal';

export function Header({ onToggleSidebar, sidebarOpen }: { onToggleSidebar: () => void; sidebarOpen: boolean }) {
  const settings = useAppStore((s) => s.settings);
  const user = useCurrentUser();
  const deps = useDepartmentMap();
  const [switchOpen, setSwitchOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="app-header">
      <button
        type="button"
        className="icon-btn"
        onClick={onToggleSidebar}
        aria-label={sidebarOpen ? 'メニューを閉じる' : 'メニューを開く'}
        aria-controls="app-sidebar"
        aria-expanded={sidebarOpen}
      >
        <span className="hide-mobile" style={{ display: 'contents' }}>
          <LayoutGrid />
        </span>
        <span className="only-mobile" style={{ display: 'none' }}>
          <Menu />
        </span>
      </button>
      <Link to="/" className="brand" aria-label={`${settings.orgName} ${settings.systemName} ホーム`}>
        <BrandMark className="brand-mark" />
        <span className="brand-name">
          {settings.orgName && <span className="brand-org">{settings.orgName}</span>}
          <span className="truncate">{settings.systemName}</span>
        </span>
      </Link>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      <div className="header-actions">
        <button type="button" className="icon-btn only-mobile" aria-label="検索" onClick={() => setSearchOpen((v) => !v)}>
          <Search />
        </button>
        <NotificationsMenu />
        {user.role === 'admin' && (
          <Link to="/admin/settings" className="icon-btn hide-mobile" aria-label="各種設定" title="各種設定">
            <Settings />
          </Link>
        )}
        <Link to="/guide" className="icon-btn hide-mobile" aria-label="ヘルプ" title="利用ガイド">
          <CircleHelp />
        </Link>
        <Dropdown
          width={260}
          trigger={(p) => (
            <button type="button" className="header-user" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-haspopup="menu" data-testid="user-menu">
              <span className="header-user-text">
                <div className="header-user-name">{user.name}</div>
                <div className="header-user-role">{user.role === 'admin' ? '管理者' : deps.get(user.departmentId)?.name}</div>
              </span>
              <Avatar user={user} />
            </button>
          )}
        >
          {(close) => (
            <>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 10px 10px' }}>
                <Avatar user={user} size="lg" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{user.name}</div>
                  <div className="muted text-sm">{deps.get(user.departmentId)?.name}</div>
                  <span className={`badge ${user.role === 'admin' ? 'badge-info' : 'badge-neutral'}`} style={{ marginTop: 4 }}>
                    {user.role === 'admin' ? '管理者' : '一般利用者'}
                  </span>
                </div>
              </div>
              <div className="menu-sep" />
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  close();
                  navigate('/reservations');
                }}
              >
                <CalendarCheck /> 自分の予約
              </button>
              <button
                type="button"
                className="menu-item"
                data-testid="switch-user"
                onClick={() => {
                  close();
                  setSwitchOpen(true);
                }}
              >
                <UserCog /> 利用者を切り替える（デモ）
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    close();
                    navigate('/admin/settings#data');
                  }}
                >
                  <RefreshCw /> デモデータの管理
                </button>
              )}
              <div className="menu-sep" />
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  close();
                  setSwitchOpen(true);
                }}
              >
                <LogOut /> ログアウト（利用者の切替）
              </button>
            </>
          )}
        </Dropdown>
      </div>
      <UserSwitchModal open={switchOpen} onClose={() => setSwitchOpen(false)} />
    </header>
  );
}

function NotificationsMenu() {
  const notifications = useAppStore((s) => s.notifications);
  const reservations = useAppStore((s) => s.reservations);
  const uid = useAppStore((s) => s.currentUserId);
  const unread = useUnreadCount();
  const roomLabel = useRoomLabel();
  const now = useNow(60_000);
  const navigate = useNavigate();

  const mine = useMemo(() => notifications.filter((n) => n.userId === uid).slice(0, 30), [notifications, uid]);
  // 60分以内に開始する自分の予約
  const upcoming = useMemo(() => {
    const today = toDateStr(now);
    const m = nowMinutes(now);
    return reservations
      .filter((r) => r.date === today && r.organizerId === uid && r.status === 'confirmed' && r.start >= m && r.start - m <= 60)
      .slice(0, 3);
  }, [reservations, uid, now]);
  const badge = unread + upcoming.length;

  return (
    <Dropdown
      width={360}
      trigger={(p) => (
        <button
          type="button"
          className="icon-btn rel"
          onClick={p.toggle}
          aria-expanded={p['aria-expanded']}
          aria-haspopup="menu"
          aria-label={`通知${badge ? `（未読${badge}件）` : ''}`}
          data-testid="notifications"
        >
          {badge ? <BellRing /> : <Bell />}
          {badge > 0 && <span className="notify-dot">{badge > 99 ? '99+' : badge}</span>}
        </button>
      )}
    >
      {(close) => (
        <div style={{ maxHeight: 460, overflowY: 'auto' }}>
          <div className="row" style={{ padding: '6px 10px 8px' }}>
            <strong style={{ fontSize: 14 }}>通知</strong>
            <span className="spacer" />
            {unread > 0 && (
              <button type="button" className="link-btn" onClick={() => markNotificationsRead()}>
                <CheckCheck /> すべて既読にする
              </button>
            )}
          </div>
          {upcoming.map((r) => (
            <button
              type="button"
              key={`up-${r.id}`}
              className="menu-item"
              style={{ alignItems: 'flex-start', background: 'var(--c-warning-50)' }}
              onClick={() => {
                close();
                navigate(`/reservations/${r.id}`);
              }}
            >
              <Clock style={{ color: 'var(--c-warning-600)', marginTop: 2 }} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700 }}>まもなく開始: {r.title}</span>
                <span className="muted text-sm">
                  {formatRange(r.start, r.end)}・{roomLabel(r.roomId)}（{r.start - nowMinutes(now)}分後）
                </span>
              </span>
            </button>
          ))}
          {mine.length === 0 && upcoming.length === 0 && <div className="muted text-sm" style={{ padding: '18px 10px', textAlign: 'center' }}>通知はありません</div>}
          {mine.map((n) => (
            <button
              type="button"
              key={n.id}
              className="menu-item"
              style={{ alignItems: 'flex-start', background: n.read ? undefined : 'var(--c-brand-50)' }}
              onClick={() => {
                markNotificationsRead([n.id]);
                close();
                if (n.link) navigate(n.link);
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  marginTop: 7,
                  borderRadius: '50%',
                  flex: 'none',
                  background: n.read ? 'transparent' : n.kind === 'rejected' || n.kind.startsWith('cancelled') || n.kind === 'blocked' ? 'var(--c-danger-600)' : 'var(--c-brand-500)',
                }}
              />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: n.read ? 500 : 700 }}>{n.title}</span>
                <span className="muted text-sm" style={{ display: 'block', whiteSpace: 'pre-line' }}>
                  {n.body}
                </span>
                <span className="muted text-xs">{formatRelative(n.createdAt, now)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  );
}
