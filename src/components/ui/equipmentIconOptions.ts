import type { EquipmentIcon as IconName } from '../../domain/types';

/** 設備マスタで選べるアイコン */
export const EQUIPMENT_ICON_OPTIONS: { value: IconName; label: string }[] = [
  { value: 'monitor', label: 'モニター' },
  { value: 'video', label: 'ビデオ会議' },
  { value: 'tv', label: 'テレビ' },
  { value: 'whiteboard', label: 'ボード' },
  { value: 'projector', label: 'プロジェクター' },
  { value: 'camera', label: 'カメラ' },
  { value: 'sofa', label: 'ソファ' },
  { value: 'food', label: '飲食' },
  { value: 'booth', label: 'ブース' },
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'other', label: 'その他' },
];
