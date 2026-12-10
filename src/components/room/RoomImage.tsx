import type { Room } from '../../domain/types';
import { roomPhoto } from './roomPhotos';

type Props = {
  room: Pick<Room, 'id' | 'type' | 'photo' | 'name'>;
  className?: string;
  label?: string;
  /** 表示幅の目安（srcset の選択に使う） */
  sizes?: string;
  /** 画面の最初に見える画像は true（遅延読み込みしない） */
  eager?: boolean;
};

export function RoomImage({ room, className, label, sizes = '400px', eager = false }: Props) {
  const alt = label ?? `${room.name}の写真`;
  // 管理画面でアップロードした写真を優先する
  if (room.photo) {
    return <img className={className} src={room.photo} alt={alt} style={{ objectFit: 'cover' }} />;
  }
  const photo = roomPhoto(room);
  return (
    <img
      className={className}
      src={photo.sm}
      srcSet={`${photo.sm} 800w, ${photo.lg} 1600w`}
      sizes={sizes}
      width={800}
      height={500}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={{ objectFit: 'cover' }}
    />
  );
}
