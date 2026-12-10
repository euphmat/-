import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { AdminGuard } from './pages/admin/AdminGuard';
import { CalendarPage } from './pages/CalendarPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { GuidePage } from './pages/GuidePage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NoticesPage } from './pages/NoticesPage';
import { ReservationDetailPage } from './pages/ReservationDetailPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { ReservePage } from './pages/ReservePage';
import { RoomDetailPage } from './pages/RoomDetailPage';
import { SearchPage } from './pages/SearchPage';
import { initStore, useAppStore } from './store/store';

const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminReservations = lazy(() => import('./pages/admin/AdminReservations'));
const AdminApprovals = lazy(() => import('./pages/admin/AdminApprovals'));
const AdminRooms = lazy(() => import('./pages/admin/AdminRooms'));
const AdminEquipment = lazy(() => import('./pages/admin/AdminEquipment'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminBlocks = lazy(() => import('./pages/admin/AdminBlocks'));
const AdminNotices = lazy(() => import('./pages/admin/AdminNotices'));
const AdminLogs = lazy(() => import('./pages/admin/AdminLogs'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));

function Loading() {
  return (
    <div className="boot" style={{ minHeight: '50vh' }}>
      <div className="spinner" />
    </div>
  );
}

export function App() {
  const status = useAppStore((s) => s.status);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initStore().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) {
    return (
      <div className="boot">
        <p>データの読み込みに失敗しました。</p>
        <p className="text-sm">{error}</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
          再読み込み
        </button>
      </div>
    );
  }
  if (status !== 'ready') {
    return (
      <div className="boot" role="status">
        <div className="spinner" />
        <span>会議室予約システムを準備しています…</span>
      </div>
    );
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="reserve" element={<ReservePage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="reservations/:id" element={<ReservationDetailPage />} />
          <Route path="reservations/:id/edit" element={<ReservePage />} />
          <Route path="facilities" element={<FacilitiesPage />} />
          <Route path="rooms/:id" element={<RoomDetailPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route
            path="reports"
            element={
              <Suspense fallback={<Loading />}>
                <ReportsPage />
              </Suspense>
            }
          />
          <Route path="notices" element={<NoticesPage />} />
          <Route path="notices/:id" element={<NoticesPage />} />
          <Route path="guide" element={<GuidePage />} />
          <Route path="admin" element={<AdminGuard />}>
            <Route index element={<AdminDashboard />} />
            <Route path="reservations" element={<AdminReservations />} />
            <Route path="approvals" element={<AdminApprovals />} />
            <Route path="rooms" element={<AdminRooms />} />
            <Route path="equipment" element={<AdminEquipment />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="blocks" element={<AdminBlocks />} />
            <Route path="notices" element={<AdminNotices />} />
            <Route path="logs" element={<AdminLogs />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
