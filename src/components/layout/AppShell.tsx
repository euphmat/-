import { useEffect, useState, useSyncExternalStore } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ConfirmHost } from '../ui/ConfirmHost';
import { ToastRegion } from '../ui/ToastRegion';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

const MOBILE_QUERY = '(max-width: 1024px)';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

function subscribeMobile(onChange: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** 画面幅がスマートフォン・タブレット（サイドバーをドロワー表示する幅）か */
function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  );
}

export function AppShell() {
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const mobile = useIsMobile();

  const toggle = () => {
    if (mobile) setDrawer((v) => !v);
    else setCollapsed((v) => !v);
  };

  return (
    <div className="app" data-collapsed={collapsed}>
      <a className="skip-link" href="#main">
        メインコンテンツへ移動
      </a>
      <ScrollToTop />
      <Header onToggleSidebar={toggle} sidebarOpen={mobile ? drawer : !collapsed} />
      <div className="app-body">
        <div className="sidebar-col">
          <Sidebar open={drawer} onNavigate={() => setDrawer(false)} />
        </div>
        <div className="sidebar-backdrop" data-open={drawer} onClick={() => setDrawer(false)} aria-hidden="true" />
        <main className="main" id="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      <ToastRegion />
      <ConfirmHost />
    </div>
  );
}
