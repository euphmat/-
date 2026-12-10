import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ConfirmHost } from '../ui/ConfirmHost';
import { ToastRegion } from '../ui/ToastRegion';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { TopProgress } from './TopProgress';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

export function AppShell() {
  // 1024px 以下ではサイドバーをドロワーとして開閉する（PC 幅では常時表示）
  const [drawer, setDrawer] = useState(false);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        メインコンテンツへ移動
      </a>
      <ScrollToTop />
      <TopProgress />
      <Header onToggleSidebar={() => setDrawer((v) => !v)} sidebarOpen={drawer} />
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
