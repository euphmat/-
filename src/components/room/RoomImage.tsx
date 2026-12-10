import type { Room } from '../../domain/types';
import { RoomIllustration } from './RoomIllustration';

export function RoomImage({ room, className, label }: { room: Pick<Room, 'id' | 'type' | 'photo' | 'name'>; className?: string; label?: string }) {
  if (room.photo) {
    return <img className={className} src={room.photo} alt={label ?? `${room.name}の写真`} style={{ objectFit: 'cover' }} />;
  }
  return <RoomIllustration className={className} type={room.type} seed={room.id} label={label ?? `${room.name}のイメージ`} />;
}
