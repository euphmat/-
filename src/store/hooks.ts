import { useEffect, useMemo, useState } from 'react';
import type { Department, Equipment, Room, Site, User } from '../domain/types';
import { useAppStore } from './store';

export function useCurrentUser(): User {
  const users = useAppStore((s) => s.users);
  const id = useAppStore((s) => s.currentUserId);
  return useMemo(
    () =>
      users.find((u) => u.id === id) ??
      users[0] ?? { id, name: '利用者', kana: '', departmentId: '', email: '', role: 'user', active: true },
    [users, id],
  );
}

export function useIsAdmin(): boolean {
  return useCurrentUser().role === 'admin';
}

export function useRoomMap(): Map<string, Room> {
  const rooms = useAppStore((s) => s.rooms);
  return useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
}

export function useSiteMap(): Map<string, Site> {
  const sites = useAppStore((s) => s.sites);
  return useMemo(() => new Map(sites.map((x) => [x.id, x])), [sites]);
}

export function useUserMap(): Map<string, User> {
  const users = useAppStore((s) => s.users);
  return useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
}

export function useDepartmentMap(): Map<string, Department> {
  const deps = useAppStore((s) => s.departments);
  return useMemo(() => new Map(deps.map((d) => [d.id, d])), [deps]);
}

export function useEquipmentMap(): Map<string, Equipment> {
  const eq = useAppStore((s) => s.equipment);
  return useMemo(() => new Map(eq.map((e) => [e.id, e])), [eq]);
}

export function useSortedSites(): Site[] {
  const sites = useAppStore((s) => s.sites);
  return useMemo(() => [...sites].sort((a, b) => a.order - b.order), [sites]);
}

/** 拠点内の会議室（並び順） */
export function useSiteRooms(siteId: string | 'all', includeSuspended = true): Room[] {
  const rooms = useAppStore((s) => s.rooms);
  const sites = useAppStore((s) => s.sites);
  return useMemo(() => {
    const siteOrder = new Map(sites.map((x) => [x.id, x.order]));
    return rooms
      .filter((r) => (siteId === 'all' || r.siteId === siteId) && (includeSuspended || r.status === 'active'))
      .sort((a, b) => (siteOrder.get(a.siteId) ?? 0) - (siteOrder.get(b.siteId) ?? 0) || a.order - b.order);
  }, [rooms, sites, siteId, includeSuspended]);
}

/** 現在時刻（interval ごとに更新） */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** 会議室の表示名（拠点名 + 会議室名） */
export function useRoomLabel(): (roomId: string) => string {
  const rooms = useRoomMap();
  const sites = useSiteMap();
  return useMemo(
    () => (roomId: string) => {
      const room = rooms.get(roomId);
      if (!room) return '（削除された会議室）';
      return `${sites.get(room.siteId)?.name ?? ''} ${room.name}`.trim();
    },
    [rooms, sites],
  );
}

export function useDocumentTitle(title: string) {
  const systemName = useAppStore((s) => s.settings.systemName);
  useEffect(() => {
    document.title = title ? `${title} | ${systemName}` : systemName;
  }, [title, systemName]);
}

/** 未読の通知数（現在の利用者） */
export function useUnreadCount(): number {
  const notifications = useAppStore((s) => s.notifications);
  const uid = useAppStore((s) => s.currentUserId);
  return useMemo(() => notifications.filter((n) => n.userId === uid && !n.read).length, [notifications, uid]);
}

export function usePendingCount(): number {
  const reservations = useAppStore((s) => s.reservations);
  return useMemo(() => reservations.filter((r) => r.status === 'pending').length, [reservations]);
}
