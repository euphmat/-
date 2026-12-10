import type { Room, RoomType } from '../../domain/types';

/** 会議室ごとの写真（public/images/rooms/<name>-sm.webp / -lg.webp） */
const ROOM_PHOTOS: Record<string, string> = {
  'tk-large': 'tk-large',
  'tk-a': 'tk-a',
  'tk-b': 'tk-b',
  'tk-c': 'tk-c',
  'tk-r1': 'tk-r1',
  'tk-r2': 'tk-r2',
  'tk-w1': 'tk-w1',
  'tk-w2': 'booth-a',
  'tk-ms': 'tk-ms',
  'os-large': 'os-large',
  'os-1': 'os-1',
  'os-2': 'os-2',
  'os-3': 'os-3',
  'os-train': 'os-train',
  'os-r': 'os-r',
  'os-w': 'booth-b',
  'os-rs': 'os-rs',
  'ng-1': 'ng-1',
  'ng-2': 'ng-2',
  'ng-r': 'ng-r',
  'ng-w': 'booth-a',
  'ng-os': 'ng-os',
  'fk-a': 'fk-a',
  'fk-b': 'fk-b',
  'fk-r': 'fk-r',
  'fk-w': 'booth-b',
};

/** 写真が用意されていない会議室（管理画面で追加した会議室など）は種類ごとの写真を使う */
const TYPE_PHOTOS: Record<RoomType, string> = {
  large: 'default-large',
  meeting: 'default-meeting',
  reception: 'default-reception',
  booth: 'booth-a',
  space: 'default-space',
};

// vite の base が './' のため、BASE_URL からの相対パスで参照する
const DIR = `${import.meta.env.BASE_URL}images/rooms/`;

export function roomPhoto(room: Pick<Room, 'id' | 'type'>): { sm: string; lg: string } {
  const name = ROOM_PHOTOS[room.id] ?? TYPE_PHOTOS[room.type] ?? 'default-meeting';
  return { sm: `${DIR}${name}-sm.webp`, lg: `${DIR}${name}-lg.webp` };
}

export const HERO_PHOTO = {
  sm: `${import.meta.env.BASE_URL}images/hero-sm.webp`,
  lg: `${import.meta.env.BASE_URL}images/hero-lg.webp`,
};
