/** 日付文字列（ローカル日付） 例: "2026-12-10" */
export type DateStr = string;
/** 0:00 からの経過分 例: 9:30 → 570 */
export type Minutes = number;

export interface Site {
  id: string;
  name: string;
  /** 所在地（市区町村まで） */
  area: string;
  order: number;
}

export type RoomType = 'large' | 'meeting' | 'reception' | 'booth' | 'space';

export const ROOM_TYPES: RoomType[] = ['large', 'meeting', 'reception', 'booth', 'space'];

export const ROOM_TYPE_LABEL: Record<RoomType, string> = {
  large: '大会議室',
  meeting: '会議室',
  reception: '応接室',
  booth: 'Web会議ブース',
  space: 'ミーティングスペース',
};

export type RoomStatus = 'active' | 'suspended';

export interface Room {
  id: string;
  siteId: string;
  name: string;
  type: RoomType;
  capacity: number;
  floor: number;
  /** 広さ（㎡） */
  area: number;
  equipmentIds: string[];
  /** 設備ごとの補足（例: monitor → "65インチ"） */
  equipmentNotes?: Record<string, string>;
  requiresApproval: boolean;
  status: RoomStatus;
  description?: string;
  /** 管理者がアップロードした写真（data URL）。未設定時はイラストを表示 */
  photo?: string;
  order: number;
}

export type EquipmentIcon =
  | 'monitor'
  | 'video'
  | 'tv'
  | 'whiteboard'
  | 'projector'
  | 'camera'
  | 'sofa'
  | 'food'
  | 'booth'
  | 'wifi'
  | 'mic'
  | 'other';

export interface Equipment {
  id: string;
  name: string;
  icon: EquipmentIcon;
  /** 空室検索の「設備条件」に表示するか */
  filterable: boolean;
  /** 検索条件での表示名（例: "モニターあり"） */
  filterLabel?: string;
  order: number;
}

export interface Department {
  id: string;
  name: string;
}

export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  name: string;
  kana: string;
  departmentId: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export type ReservationStatus = 'confirmed' | 'pending' | 'rejected' | 'cancelled';

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  confirmed: '予約確定',
  pending: '承認待ち',
  rejected: '却下',
  cancelled: 'キャンセル',
};

export type Purpose = '社内会議' | '来客対応' | '面接' | '研修・勉強会' | 'Web会議' | 'その他';

export const PURPOSES: Purpose[] = ['社内会議', '来客対応', '面接', '研修・勉強会', 'Web会議', 'その他'];

export type RecurrenceFreq = 'none' | 'weekdays' | 'weekly' | 'biweekly' | 'monthly';

export const RECURRENCE_LABEL: Record<RecurrenceFreq, string> = {
  none: '繰り返さない',
  weekdays: '毎日（平日のみ）',
  weekly: '毎週',
  biweekly: '隔週',
  monthly: '毎月（同じ日）',
};

export interface Reservation {
  id: string;
  roomId: string;
  date: DateStr;
  start: Minutes;
  end: Minutes;
  title: string;
  attendees: number;
  organizerId: string;
  participantIds?: string[];
  purpose?: Purpose;
  /** 社外参加者あり */
  external?: boolean;
  /** Teams 会議を利用 */
  online?: boolean;
  /** 会議名を他の利用者に公開しない */
  isPrivate?: boolean;
  note?: string;
  status: ReservationStatus;
  /** 繰り返し予約のシリーズ ID */
  seriesId?: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  decidedAt?: string;
  decidedBy?: string;
  rejectReason?: string;
  cancelledAt?: string;
  cancelReason?: string;
}

/** メンテナンス・利用停止枠（1日単位） */
export interface Block {
  id: string;
  roomId: string;
  date: DateStr;
  start: Minutes;
  end: Minutes;
  reason: string;
  groupId?: string;
  createdBy: string;
  createdAt: string;
}

export type NoticeCategory = 'important' | 'info' | 'maintenance';

export const NOTICE_CATEGORY_LABEL: Record<NoticeCategory, string> = {
  important: '重要',
  info: 'お知らせ',
  maintenance: 'メンテナンス',
};

export interface Notice {
  id: string;
  date: DateStr;
  title: string;
  body: string;
  category: NoticeCategory;
  pinned: boolean;
  createdBy: string;
}

export type NotificationKind =
  | 'approval-request'
  | 'approved'
  | 'rejected'
  | 'cancelled-by-admin'
  | 'changed-by-admin'
  | 'blocked';

export interface AppNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link?: string;
  createdAt: string;
  read: boolean;
}

export type LogAction =
  | '予約登録'
  | '承認申請'
  | '予約変更'
  | '予約キャンセル'
  | '承認'
  | '却下'
  | '会議室登録'
  | '会議室更新'
  | '会議室削除'
  | '設備登録'
  | '設備更新'
  | '設備削除'
  | '利用者登録'
  | '利用者更新'
  | 'お知らせ登録'
  | 'お知らせ更新'
  | 'お知らせ削除'
  | '利用停止設定'
  | '利用停止解除'
  | '設定変更'
  | 'データ初期化'
  | 'データ取込';

export interface OperationLog {
  id: string;
  at: string;
  userId: string;
  action: LogAction;
  target: string;
  detail?: string;
}

export interface Settings {
  /** 組織名（ヘッダーのシステム名の前に表示。空なら非表示） */
  orgName: string;
  systemName: string;
  /** 予約可能時間帯 */
  openTime: Minutes;
  closeTime: Minutes;
  /** 稼働率の集計に使う基準時間帯（コアタイム） */
  coreStart: Minutes;
  coreEnd: Minutes;
  /** 予約の時間単位（分） */
  slotMinutes: 15 | 30;
  /** 何日先まで予約できるか */
  maxAdvanceDays: number;
  /** 1回あたりの最大利用時間（分） */
  maxDurationMinutes: number;
  /** 土日祝日の予約を一般利用者に許可するか */
  allowWeekendHoliday: boolean;
  /** 予約フォームの既定の利用時間（分） */
  defaultDuration: number;
}

export interface AppData {
  sites: Site[];
  rooms: Room[];
  equipment: Equipment[];
  departments: Department[];
  users: User[];
  reservations: Reservation[];
  blocks: Block[];
  notices: Notice[];
  notifications: AppNotification[];
  logs: OperationLog[];
  settings: Settings;
  /** ユーザー ID → お気に入り会議室 ID */
  favorites: Record<string, string[]>;
  /** ユーザー ID → 既読お知らせ ID */
  noticeReads: Record<string, string[]>;
  meta: DataMeta;
}

export interface DataMeta {
  schemaVersion: number;
  /** デモデータを生成した日 */
  seededOn: DateStr;
  /** 既定の組織名（ヘッダーに表示）を設定済みか。以前のバージョンのデータは未設定（空欄）のため 1 回だけ補う */
  orgNameApplied?: boolean;
}

export type CollectionKey = Exclude<keyof AppData, never>;
