import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Outlet, useLocation } from "react-router";
import { useSimulatedLoad } from "../../store/network";
import { ConfirmHost } from "../ui/ConfirmHost";
import { ToastRegion } from "../ui/ToastRegion";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { TopProgress } from "./TopProgress";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

/**
 * 読み込み中にする単位。空室検索は結果の仮表示が別にあるので除く。
 * お知らせは一覧と記事を同じ画面として扱う（開くと記事の URL に切り替わるため）。
 */
function pageKey(pathname: string): string | null {
  if (pathname === '/search') return null;
  if (pathname.startsWith('/notices')) return '/notices';
  return pathname;
}

/** 画面を切り替えたときに短く出す読み込み中の仮表示 */
function PageOutlet() {
  const { pathname } = useLocation();
  const loading = useSimulatedLoad(pageKey(pathname));
  if (!loading) return <Outlet />;
  return (
    <div className="page page-loading" role="status" aria-label="読み込み中">
      <span className="skeleton" style={{ width: 180, height: 12 }} />
      <span
        className="skeleton"
        style={{ width: 280, height: 26, marginTop: 14 }}
      />
      <span
        className="skeleton"
        style={{ width: 420, maxWidth: "100%", height: 14, marginTop: 10 }}
      />
      <div className="page-loading-grid">
        {[0, 1, 2].map((i) => (
          <span key={i} className="skeleton" style={{ height: 92 }} />
        ))}
      </div>
      <span className="skeleton" style={{ height: 280, marginTop: 16 }} />
    </div>
  );
}

const NARROW_QUERY = "(max-width: 1024px)";
const COLLAPSED_KEY = "mrs.sidebarCollapsed";

function subscribeNarrow(cb: () => void) {
  const mq = window.matchMedia(NARROW_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const isNarrow = () => window.matchMedia(NARROW_QUERY).matches;

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function AppShell() {
  // PC 幅: サイドバーを畳む／広げる（状態はこのブラウザに保存）
  // 1024px 以下: サイドバーを画面の上に重ねるドロワーとして開閉する
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const sidebarOpen = narrow ? drawer : !collapsed;

  const toggleSidebar = useCallback(() => {
    if (isNarrow()) {
      setDrawer((v) => !v);
      return;
    }
    setCollapsed((v) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, v ? "0" : "1");
      } catch {
        /* 保存できなくても開閉はできる */
      }
      return !v;
    });
  }, []);

  // 幅が切り替わったらドロワーは閉じておく
  const [prevNarrow, setPrevNarrow] = useState(narrow);
  if (prevNarrow !== narrow) {
    setPrevNarrow(narrow);
    setDrawer(false);
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        メインコンテンツへ移動
      </a>
      <ScrollToTop />
      <TopProgress />
      <Header onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
      <div className="app-body" data-collapsed={collapsed}>
        <div className="sidebar-col">
          <Sidebar open={drawer} onNavigate={() => setDrawer(false)} />
        </div>
        <div
          className="sidebar-backdrop"
          data-open={drawer}
          onClick={() => setDrawer(false)}
          aria-hidden="true"
        />
        <main className="main" id="main" tabIndex={-1}>
          <PageOutlet />
        </main>
      </div>
      <ToastRegion />
      <ConfirmHost />
    </div>
  );
}
