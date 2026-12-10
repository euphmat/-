import { Armchair, Camera, Monitor, PanelsTopLeft, Phone, Presentation, Projector, Sofa, Tv, Utensils, Video, Wifi } from 'lucide-react';
import type { EquipmentIcon as IconName } from '../../domain/types';

const MAP = {
  monitor: Monitor,
  video: Video,
  tv: Tv,
  whiteboard: Presentation,
  projector: Projector,
  camera: Camera,
  sofa: Sofa,
  food: Utensils,
  booth: Phone,
  wifi: Wifi,
  mic: PanelsTopLeft,
  other: Armchair,
} as const;

export function EquipmentIcon({ icon, size = 14 }: { icon: IconName; size?: number }) {
  const C = MAP[icon] ?? Armchair;
  return <C size={size} aria-hidden="true" />;
}
