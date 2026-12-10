import type { Reservation, User } from '../../domain/types';

export type EventKind = 'mine' | 'other' | 'pending';

export function eventKind(r: Reservation, currentUserId: string): EventKind {
  if (r.status === 'pending') return 'pending';
  return r.organizerId === currentUserId || r.participantIds?.includes(currentUserId) ? 'mine' : 'other';
}

/** 非公開予約は本人・管理者以外には会議名を伏せる */
export function canSeeDetails(r: Reservation, user: Pick<User, 'id' | 'role'>): boolean {
  return !r.isPrivate || r.organizerId === user.id || user.role === 'admin' || !!r.participantIds?.includes(user.id);
}

export function displayTitle(r: Reservation, user: Pick<User, 'id' | 'role'>): string {
  return canSeeDetails(r, user) ? r.title : '予約済み（非公開）';
}

/** 本人または管理者のみ変更・キャンセル可能 */
export function canManage(r: Reservation, user: Pick<User, 'id' | 'role'>): boolean {
  return r.organizerId === user.id || r.createdBy === user.id || user.role === 'admin';
}
